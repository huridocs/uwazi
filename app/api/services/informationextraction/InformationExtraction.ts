/* eslint-disable class-methods-use-this */
/* eslint-disable max-lines */
/* eslint-disable max-statements */
import urljoin from 'url-join';
import { ObjectId } from 'mongodb';

import moment from 'moment';
import { storage } from '#api/files/index.js';
import { TaskManager } from '#api/services/tasksmanager/TaskManager.js';
import { IXSuggestionsDAOFactory } from '#api/suggestions/infrastructure/IXSuggestionsDAOFactory.js';
import { SegmentationDirectoryFactory } from '#segmentation';
import { EnforcedWithId } from '#api/odm/index.js';
import { tenants } from '#api/tenants/index.js';
import { emitToTenantAdminsAndEditors } from '#api/socketio/setupSockets.js';
import { FilesDAOFactory } from '#api/core/infrastructure/factories/FilesDAOFactory.js';
import { EntityDBO } from '#api/core/infrastructure/mongodb/entity/EntityDBO.js';
import entities from '#api/entities/entities.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { ExternalCall, ExternalServiceError } from '#errors';
import request from '#shared/JSONRequest.js';
import { IX_SERVICE } from './serviceName.js';
import { EntitySchema } from '#shared/types/entityType.js';
import {
  PropertySelectionSchema,
  LanguageISO6391,
  ObjectIdSchema,
  PropertySchema,
} from '#shared/types/commonTypes.js';
import { ModelStatus } from '#shared/types/IXModelSchema.js';
import { FileType } from '#shared/types/fileType.js';
import {
  BATCH_SIZE_FOR_PDF,
  BATCH_SIZE_FOR_PROPERTY,
  FileWithAggregation,
  getEntitiesForSuggestions,
  getFilesForSuggestionsBatch,
  propertyTypeIsWithoutPropertySelections,
} from '#api/services/informationextraction/ixMaterials.js';
import { Suggestions } from '#api/suggestions/suggestions.js';
import { IXExtractorType } from '#shared/types/extractorType.js';
import { LanguageUtils } from '#shared/language/index.js';
import { IXModelType } from '#shared/types/IXModelType.js';
import { ParagraphSchema } from '#shared/types/segmentationType.js';
import { ArrayUtils } from '#api/common.v2/utils/Array.js';
import { retryWithBackoff, descriptiveError } from '#api/utils/retryWithBackoff.js';
import { SuggestionFactory } from '#api/suggestions/suggestionFactory.js';
import { AcceptSuggestionsFactory } from '#api/suggestions/infrastructure/AcceptSuggestionsFactory.js';
import { IXSuggestionType } from '#shared/types/suggestionType.js';
import ixmodels from './ixmodels.js';
import { Extractors } from './ixextractors.js';
import {
  CommonSuggestion,
  RawSuggestion,
  TextSelectionSuggestion,
  ValuesSelectionSuggestion,
  formatSuggestionFacade,
} from './suggestionFormatting.js';
import { ExtractionKey } from './ExtractionKey.js';
import { IXTrainModelJob } from './TrainModelJob.js';
import { IXServices } from './IXServices.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';

const defaultTrainingLanguage = 'en';

const NOT_SEGMENTED_MESSAGE =
  'Documents are not segmented yet. Try again once PDF segmentation has finished.';

/**
 * What an attempt to send the next batch of a find run actually did. A run that stopped has
 * already emitted its terminal status; callers answering a request must report the same thing.
 */
type SuggestionsBatchOutcome = { started: true } | { started: false; message: string };

/** Marks a terminal `ready` status as a run that ended without doing its work. */
type ReadyStatusData = { error: true };

const suggestionsDao = () => IXSuggestionsDAOFactory.default();

type TaskTypes = 'suggestions' | 'create_model';

interface TaskParameters {
  id: string;
  multi_value?: boolean;
  options?: { label: string; id: string }[];
  metadata?: { [key: string]: string };
}

interface TaskMessage {
  tenant: string;
  task: TaskTypes;
  params?: TaskParameters;
}

type ResultParameters = TaskParameters;

interface ResultMessage<P = ResultParameters> {
  tenant: string;
  task: TaskTypes;
  params?: P;
  data_url?: string;
  file_url?: string;
  success?: boolean;
  error_message?: string;
}

interface InternalResultParameters {
  id: ObjectId;
}

type IXResultsMessage = ResultMessage;

type InternalIXResultsMessage = ResultMessage<InternalResultParameters>;

interface CommonMaterialsData {
  xml_file_name: string;
  id: string;
  tenant: string;
  xml_segments_boxes?: ParagraphSchema[];
  page_width?: number;
  page_height?: number;
  useForTraining?: boolean;
}

interface LabeledMaterialsData extends CommonMaterialsData {
  language_iso: string;
}

interface TextSelectionMaterialsData extends LabeledMaterialsData {
  label_text: FileWithAggregation['propertyValue'];
  entity_name?: string;
  source_text?: string;
  label_segments_boxes:
    (Omit<ParagraphSchema, 'page_number'> & { page_number?: string })[] | undefined;
}

interface ValuesSelectionMaterialsData extends LabeledMaterialsData {
  values: { id: string; label: string }[];
}

type MaterialsData =
  CommonMaterialsData | TextSelectionMaterialsData | ValuesSelectionMaterialsData;

interface PropertySourceMaterials {
  entity_name: string;
  language_iso: string;
  id: string;
  tenant: string;
  source_text: string;
  label_text?: any;
  values?: { id: string; label: string }[];
  useForTraining?: boolean;
}

type IXTaskManager = TaskManager<TaskMessage, IXResultsMessage>;

class InformationExtraction {
  static SERVICE_NAME = 'information_extraction';

  public taskManager: TaskManager<TaskMessage, IXResultsMessage>;

  static mock: any;

  constructor() {
    this.taskManager = new TaskManager<TaskMessage, IXResultsMessage>({
      serviceName: InformationExtraction.SERVICE_NAME,
      processResults: this.processResults,
    });
  }

  start() {
    this.taskManager.subscribeToResults();
  }

  async stop() {
    await this.taskManager.stop();
  }

  private async handleFailedStatus(
    message: InternalIXResultsMessage,
    currentModel: IXModelType | undefined
  ) {
    const errorMessage = message.error_message || 'Task failed';

    if (message.task === 'create_model') {
      await IXServices.saveModelProcess(message.params!.id, ModelStatus.failed, {
        findingSuggestions: false,
      });

      if (currentModel?._id) {
        await ixmodels.unsetFindSuggestionsData(currentModel._id);
      }

      if (currentModel?.findingSuggestions) {
        await suggestionsDao().markProcessingAsFailed(message.params!.id, errorMessage);
      }

      emitToTenantAdminsAndEditors(
        message.tenant,
        'ix_model_status',
        message.params!.id.toString(),
        'error',
        errorMessage
      );
      return;
    }

    // message.task === 'suggestions'
    // Stop the current run, keep model healthy
    await this.stopModel(message.params!.id);

    if (currentModel?.findingSuggestions) {
      await suggestionsDao().markProcessingAsFailed(message.params!.id, errorMessage);
    }

    // Inform UI the run ended without flipping model to error
    emitToTenantAdminsAndEditors(
      message.tenant,
      'ix_model_status',
      message.params!.id.toString(),
      'ready',
      'Suggestions run failed',
      { error: true }
    );
  }

  requestResults = async (message: InternalIXResultsMessage) =>
    retryWithBackoff(async () => {
      try {
        const response = await request.get(message.data_url);
        return JSON.parse(response.json);
      } catch (error) {
        throw descriptiveError(error);
      }
    });

  static sendXmlToService = async (
    serviceUrl: string,
    xmlName: string,
    extractorId: ObjectIdSchema,
    type: string
  ) =>
    // Outside the retries, which decide on the status and code of the original error.
    ExternalCall.to(IX_SERVICE, async () =>
      retryWithBackoff(async () => {
        try {
          const fileContent = await storage.fileContents(xmlName, 'segmentation');
          const endpoint = type === 'labeled_data' ? 'xml_to_train' : 'xml_to_predict';
          const url = urljoin(serviceUrl, endpoint, tenants.current().name, extractorId.toString());
          return await request.uploadFile(url, xmlName, fileContent);
        } catch (error) {
          if (error instanceof ExternalServiceError) throw error;
          throw descriptiveError(error);
        }
      })
    );

  // eslint-disable-next-line max-params
  extendMaterialsWithLabeledData = (
    propertyLabeledData: PropertySelectionSchema | undefined,
    propertyValue: FileWithAggregation['propertyValue'],
    propertyType: FileWithAggregation['propertyType'],
    file: FileWithAggregation,
    _data: CommonMaterialsData
  ): MaterialsData => {
    const languageIso =
      LanguageUtils.fromISO639_3(file.language!, false)?.ISO639_1 || defaultTrainingLanguage;

    let data: MaterialsData = { ..._data, language_iso: languageIso };

    const noPropertySelectionsData = propertyTypeIsWithoutPropertySelections(propertyType);

    if (!noPropertySelectionsData && propertyLabeledData) {
      data = {
        ...data,
        label_text: propertyValue || propertyLabeledData?.selection?.text,
        label_segments_boxes: propertyLabeledData.selection?.selectionRectangles?.map(r => {
          const { page, ...rectangle } = r;
          return { ...rectangle, page_number: page };
        }),
      };
    }

    if (noPropertySelectionsData) {
      if (!Array.isArray(propertyValue)) {
        throw new Error('Property value should be an array');
      }
      data = {
        ...data,
        values: propertyValue.map(({ value, label }) => ({ id: value, label })),
      };
    }

    return data;
  };

  // eslint-disable-next-line max-params
  sendMaterials = async (
    files: FileWithAggregation[],
    extractor: IXExtractorType,
    serviceUrl: string,
    targetProperty: PropertySchema,
    type = 'labeled_data'
  ) => {
    if (files.length === 0) {
      throw new Error('No files with segmentations to be used for training');
    }

    await Promise.all(
      files.map(async file => {
        const xmlName = file.segmentation.xmlname!;
        const xmlExists = await storage.fileExists(xmlName, 'segmentation');

        const propertyLabeledData = file.propertySelections?.find(
          labeledData => labeledData.name === extractor.property
        );
        const { propertyValue, propertyType } = file;

        const missingData = propertyTypeIsWithoutPropertySelections(propertyType)
          ? !propertyValue
          : type === 'labeled_data' && !propertyLabeledData;

        if (!xmlExists || missingData) return;

        await InformationExtraction.sendXmlToService(serviceUrl, xmlName, extractor._id, type);

        let data: MaterialsData = {
          xml_file_name: xmlName,
          id: extractor._id.toString(),
          tenant: tenants.current().name,
          xml_segments_boxes: file.segmentation.segmentation?.paragraphs,
          page_width: file.segmentation.segmentation?.page_width,
          page_height: file.segmentation.segmentation?.page_height,
        };

        if (type === 'labeled_data' && !missingData) {
          data = this.extendMaterialsWithLabeledData(
            propertyLabeledData,
            propertyValue,
            propertyType,
            file,
            data
          );
        }

        await ExternalCall.to(IX_SERVICE, async () =>
          request.post(urljoin(serviceUrl, type), data)
        );
      })
    );

    if (type === 'prediction_data') {
      const suggestions = await suggestionsDao().getByFileIds(
        extractor._id,
        files.map(f => f._id)
      );

      await Suggestions.saveMultiple(
        suggestions.map(suggestion =>
          SuggestionFactory.markAsProcessing({ suggestion, targetProperty })
        )
      );
    }
  };

  sendMaterialsForPDF = async (
    files: FileWithAggregation[],
    extractor: IXExtractorType,
    targetProperty: PropertySchema
  ) => {
    const serviceUrl = await this.serviceUrl();
    await this.sendMaterials(files, extractor, serviceUrl, targetProperty, 'prediction_data');
  };

  // eslint-disable-next-line max-params
  async sendMaterialsForProperty(
    entitiesForTraining: EntitySchema[],
    extractor: IXExtractorType,
    serviceUrl: string,
    targetProperty: PropertySchema,
    type = 'labeled_data'
  ) {
    await ArrayUtils.sequentialFor(entitiesForTraining, async entity => {
      const extractionKey = ExtractionKey.create({
        entitySharedId: entity.sharedId!,
        language: entity.language as LanguageISO6391,
      });

      if (!extractor.source.property) {
        throw new Error('Extractor has not property configured');
      }

      const data: PropertySourceMaterials = {
        entity_name: extractionKey.key,
        language_iso: extractionKey.language,
        id: extractor._id.toString(),
        tenant: tenants.current().name,
        source_text: IXServices.extractSourceText({ entity, extractor }),
      };

      if (type === 'labeled_data') {
        if (['multiselect', 'relationship', 'select'].includes(targetProperty.type)) {
          const values = entity?.metadata?.[extractor.property]?.map(({ value, label }) => ({
            id: String(value),
            label,
          }));

          const hasValue = !!values?.filter(v => !!v.id)?.length;
          if (!values || !hasValue) {
            return;
          }

          data.values = values as { id: string; label: string }[];
        } else {
          let labelText = entity.metadata?.[extractor.property]?.[0]?.value;

          if (targetProperty.type === 'date') {
            labelText = moment(Number(labelText) * 1000)
              .utc()
              .format('YYYY-MM-DD');
          }

          if (extractor.property === 'title') {
            labelText = entity.title;
          }

          if (typeof labelText === 'undefined') {
            return;
          }

          data.label_text = String(labelText);
        }
      }

      await ExternalCall.to(IX_SERVICE, async () => request.post(urljoin(serviceUrl, type), data));
    });

    if (type === 'prediction_data') {
      const suggestions = await suggestionsDao().getByEntityLanguagePairs(
        extractor._id,
        entitiesForTraining.map(e => ({ sharedId: e.sharedId!, language: e.language! }))
      );

      await Suggestions.saveMultiple(
        suggestions.map(suggestion =>
          SuggestionFactory.markAsProcessing({ suggestion, targetProperty })
        )
      );
    }
  }

  _getEntityFromFile = async (file: EnforcedWithId<FileType> | FileWithAggregation) => {
    let [entity] = await entities.getUnrestricted({
      sharedId: file.entity,
      language: LanguageUtils.fromISO639_3(file.language!)?.ISO639_1,
    });

    if (!entity) {
      const defaultLanguageKey = await SettingsDataSourceFactory.default().getDefaultLanguageKey();
      [entity] = await entities.getUnrestricted({
        sharedId: file.entity,
        language: defaultLanguageKey,
      });
    }
    return entity;
  };

  _getEntityFromSuggestion = async (rawSuggestion: RawSuggestion): Promise<null | EntityDBO> => {
    const fileId = await SegmentationDirectoryFactory.default().fileIdForXml(
      rawSuggestion.xml_file_name
    );

    if (!fileId) {
      return null;
    }
    const dao = FilesDAOFactory.default();
    const fileResult = await dao.getById(fileId);

    if (fileResult.isError()) {
      return null;
    }

    const file = fileResult.getDataOrThrow();

    return this._getEntityFromFile(file);
  };

  async appendSuggestionModelData(
    extractor: EnforcedWithId<IXExtractorType>,
    currentSuggestion: EnforcedWithId<IXSuggestionType>
  ) {
    const model = await ixmodels.getByExtractorId(extractor._id);

    if (model?.processRun?.suggestionsRunTimestamp) {
      return {
        ...currentSuggestion,
        modelData: {
          ...(currentSuggestion.modelData || {}),
          suggestionsRunTimestamp: model.processRun.suggestionsRunTimestamp,
        },
      };
    }

    return currentSuggestion;
  }

  async saveSuggestionsForTextSource(
    extractor: EnforcedWithId<IXExtractorType>,
    rawSuggestions: RawSuggestion[],
    message: InternalIXResultsMessage
  ) {
    const targetProperty = await IXServices.getTargetProperty({ extractor });

    await ArrayUtils.sequentialFor(rawSuggestions, async rawSuggestion => {
      if (!rawSuggestion.entity_name) {
        return;
      }

      const extractionKey = new ExtractionKey(rawSuggestion.entity_name);

      const originalSuggestion = await suggestionsDao().getOneForEntity({
        extractorId: extractor._id,
        entityId: extractionKey.entitySharedId,
        language: extractionKey.language,
      });

      // The batch comes from a destructive read on the ML service, so one entry we cannot
      // place must not abort the rest of it. Without a blank suggestion to update there is
      // no linkage (entityId / extractorId / language) to write, and saving anyway inserts
      // the malformed rows migration 196 has to delete. Matches the pdf source path.
      if (!originalSuggestion) {
        return;
      }

      const currentSuggestion = await this.appendSuggestionModelData(extractor, originalSuggestion);

      const suggestion = formatSuggestionFacade.formatSuggestionTextSource(
        targetProperty,
        rawSuggestion,
        currentSuggestion,
        message
      );

      await Suggestions.save(SuggestionFactory.markAsReady({ suggestion, targetProperty }));
    });
  }

  async saveSuggestionsForPdfSource(
    extractor: EnforcedWithId<IXExtractorType>,
    rawSuggestions: RawSuggestion[],
    message: InternalIXResultsMessage
  ) {
    const targetProperty = await IXServices.getTargetProperty({ extractor });

    return Promise.all(
      rawSuggestions.map(async rawSuggestion => {
        const entity = await this._getEntityFromSuggestion(rawSuggestion);
        if (!entity) {
          return Promise.resolve();
        }

        const fileId = await SegmentationDirectoryFactory.default().fileIdForXml(
          rawSuggestion.xml_file_name
        );

        if (!fileId) {
          return Promise.resolve();
        }

        const originalSuggestion = await suggestionsDao().getOneForFile({
          extractorId: extractor._id,
          entityId: entity.sharedId!,
          fileId: new ObjectId(fileId),
        });

        if (!originalSuggestion) {
          return Promise.resolve();
        }

        const currentSuggestion = await this.appendSuggestionModelData(
          extractor,
          originalSuggestion
        );

        const suggestion = formatSuggestionFacade.formatSuggestionPdfSource(
          targetProperty,
          rawSuggestion,
          currentSuggestion,
          entity as unknown as EntitySchema,
          message
        );

        return Suggestions.save(SuggestionFactory.markAsReady({ suggestion, targetProperty }));
      })
    );
  }

  saveSuggestionsManager = async (message: InternalIXResultsMessage) => {
    const [extractor, rawSuggestions] = await Promise.all([
      Extractors.getById(message.params!.id),
      this.requestResults(message),
    ]);

    if (extractor?.source.pdf) {
      return this.saveSuggestionsForPdfSource(extractor, rawSuggestions, message);
    }

    if (extractor?.source.property) {
      return this.saveSuggestionsForTextSource(extractor, rawSuggestions, message);
    }

    return Promise.resolve();
  };

  serviceUrl = async () => {
    const metadataExtraction =
      await SettingsDataSourceFactory.default().readFeature('metadataExtraction');
    const serviceUrl = metadataExtraction?.url;
    if (!serviceUrl) {
      throw new Error('No url for metadata extraction service');
    }

    return serviceUrl;
  };

  getSuggestionsStatus = async (extractorId: ObjectIdSchema, model: IXModelType) => {
    // If a selected-IDs run is active (queue present), compute per-run entity progress using IDs
    const hasSelectedQueue = Array.isArray(model.processRun?.findSuggestionsSharedIds);
    if (model.findingSuggestions && hasSelectedQueue) {
      const remainingIds = Array.isArray(model.processRun?.findSuggestionsSharedIds)
        ? model.processRun!.findSuggestionsSharedIds!.length
        : 0;
      const total = model.processRun?.findSuggestionsInitialSharedIdsCount ?? remainingIds;
      // processed includes pre-processed ones: total is original selected, remaining are pending
      const processed = Math.max(0, total - remainingIds);
      return { total, processed };
    }

    // Default behavior for training/test runs OR process_extractor runs with filters:
    // Prefer counting suggestions tagged with this run's timestamp, to handle cases
    // where 'date' may not be updated (e.g., re-suggesting obsolete items).
    let processedSuggestions = 0;
    if (model.processRun?.suggestionsRunTimestamp) {
      processedSuggestions = await suggestionsDao().countProcessedInRun(
        extractorId,
        model.processRun.suggestionsRunTimestamp
      );
    } else {
      const since = model.creationDate;
      processedSuggestions = await suggestionsDao().countProcessedSince(extractorId, since);
    }
    const status = {
      total: model.totalSuggestionsToFind,
      processed: processedSuggestions,
    };
    return status;
  };

  updateSuggestionStatus = async (message: InternalIXResultsMessage, passedModel: IXModelType) => {
    const currentModel = passedModel._id ? await ixmodels.getById(passedModel._id) : undefined;
    const suggestionsStatus = await this.getSuggestionsStatus(
      message.params!.id,
      currentModel || passedModel
    );
    emitToTenantAdminsAndEditors(
      message.tenant,
      'ix_model_status',
      message.params!.id.toString(),
      'processing_suggestions',
      '',
      suggestionsStatus
    );
  };

  determineBatchSize = async (
    extractorId: ObjectIdSchema,
    model: IXModelType,
    source: 'pdf' | 'property',
    computedBatch: boolean
  ) => {
    const MAX_BATCH_SIZE = source === 'pdf' ? BATCH_SIZE_FOR_PDF : BATCH_SIZE_FOR_PROPERTY;
    if (!computedBatch) {
      return MAX_BATCH_SIZE;
    }

    const suggestionsStatus = await this.getSuggestionsStatus(extractorId, model);
    const remaining = (model.totalSuggestionsToFind || 0) - suggestionsStatus.processed;
    const batchSize = Math.max(0, Math.min(remaining, MAX_BATCH_SIZE));
    return batchSize;
  };

  stopModelAndEmitReadyMessage = async (
    extractorId: ObjectIdSchema,
    message: string,
    data?: ReadyStatusData
  ) => {
    await this.stopModel(extractorId);
    emitToTenantAdminsAndEditors(
      tenants.current().name,
      'ix_model_status',
      extractorId,
      'ready',
      message,
      ...(data ? [data] : [])
    );
  };

  getAndSendMaterialsForPDF = async ({
    extractor,
    model,
    targetProperty,
    computedBatch,
  }: {
    extractor: EnforcedWithId<IXExtractorType>;
    model: IXModelType;
    targetProperty: PropertySchema;
    computedBatch: boolean;
  }): Promise<SuggestionsBatchOutcome> => {
    const extractorId = extractor._id;
    const batchSize = await this.determineBatchSize(extractorId, model, 'pdf', computedBatch);
    const { files: filesForSuggestions, awaitingSegmentation } = await getFilesForSuggestionsBatch(
      extractorId,
      batchSize
    );

    if (!filesForSuggestions.length) {
      return this.stopRun(extractorId, awaitingSegmentation);
    }

    try {
      await this.sendMaterialsForPDF(filesForSuggestions, extractor, targetProperty);
    } catch (error) {
      if (error.message === 'No files with segmentations to be used for training') {
        return this.stopRun(extractorId, true);
      }
      throw error;
    }
    return { started: true };
  };

  private stopRun = async (
    extractorId: ObjectIdSchema,
    awaitingSegmentation: boolean
  ): Promise<SuggestionsBatchOutcome> => {
    if (awaitingSegmentation) {
      await this.stopModelAndEmitReadyMessage(extractorId, NOT_SEGMENTED_MESSAGE, { error: true });
      return { started: false, message: NOT_SEGMENTED_MESSAGE };
    }

    await this.stopModelAndEmitReadyMessage(extractorId, 'Completed');
    return { started: false, message: 'Completed' };
  };

  getAndSendMaterialsForProperty = async ({
    extractor,
    model,
    targetProperty,
    computedBatch,
  }: {
    extractor: EnforcedWithId<IXExtractorType>;
    model: IXModelType;
    targetProperty: PropertySchema;
    computedBatch: boolean;
  }): Promise<SuggestionsBatchOutcome> => {
    const extractorId = extractor._id;
    const batchSize = await this.determineBatchSize(extractorId, model, 'property', computedBatch);
    const entitiesForSuggestions = await getEntitiesForSuggestions(extractorId, batchSize);

    if (!entitiesForSuggestions.length) {
      return this.stopRun(extractorId, false);
    }

    await this.sendMaterialsForProperty(
      entitiesForSuggestions,
      extractor,
      await this.serviceUrl(),
      targetProperty,
      'prediction_data'
    );

    return { started: true };
  };

  startSuggestionsTask = async (extractor: EnforcedWithId<IXExtractorType>) => {
    await this.taskManager.startTask({
      task: 'suggestions',
      tenant: tenants.current().name,
      params: {
        id: extractor._id.toString(),
        metadata: {
          extractor_name: extractor.name || '',
          property: extractor.property || '',
          templates: Array.isArray(extractor.templates) ? extractor.templates.join(',') : '',
        },
      },
    });
  };

  sendMaterialsAndTaskSuggestions = async (
    extractor: EnforcedWithId<IXExtractorType>,
    model: IXModelType,
    computedBatch: boolean = true
  ): Promise<SuggestionsBatchOutcome> => {
    const targetProperty = await IXServices.getTargetProperty({ extractor });
    const processingParams = { extractor, model, targetProperty, computedBatch };

    if (extractor.source.pdf) {
      const outcome = await this.getAndSendMaterialsForPDF(processingParams);
      if (!outcome.started) return outcome;
    }

    if (extractor.source.property) {
      const outcome = await this.getAndSendMaterialsForProperty(processingParams);
      if (!outcome.started) return outcome;
    }

    await this.startSuggestionsTask(extractor);
    return { started: true };
  };

  getSuggestions = async (extractorId: ObjectIdSchema) => {
    const extractor = await Extractors.getById(extractorId);
    if (!extractor) return;

    const model = (await ixmodels.getByExtractorId(extractorId))!;

    if (model?.totalSuggestionsToFind === 0) {
      await this.stopModelAndEmitReadyMessage(extractorId, 'Completed');
      return;
    }

    const suggestionsStatus = await this.getSuggestionsStatus(extractorId, model);
    if (
      model.totalSuggestionsToFind != null &&
      suggestionsStatus.processed >= model.totalSuggestionsToFind
    ) {
      await this.stopModelAndEmitReadyMessage(extractorId, 'Completed');
      return;
    }

    await this.sendMaterialsAndTaskSuggestions(extractor, model);
  };

  trainModel = async (
    extractorId: ObjectIdSchema,
    suggestionsToFind?: number,
    options?: { samplePolicy?: 'only_marked' | 'marked_plus_labeled' }
  ) => {
    const tenant = tenants.current();
    await ixmodels.startTraining(extractorId, { suggestionsToFind });

    if (options?.samplePolicy) {
      await ixmodels.setProcessRun(extractorId.toString(), {
        samplePolicy: options.samplePolicy,
      });
    }

    emitToTenantAdminsAndEditors(
      tenant.name,
      'ix_model_status',
      extractorId.toString(),
      'processing_model'
    );

    const dispatcher = ExecutionContext.jobsDispatcher;

    await dispatcher.dispatch(IXTrainModelJob, { extractorId: extractorId.toString() });

    return { status: 'processing_model', message: 'Training model' };
  };

  status = async (extractorId: ObjectIdSchema) => {
    const currentModel = await ixmodels.getByExtractorId(extractorId);

    if (!currentModel) {
      return { status: 'ready', message: 'Ready' };
    }

    if (currentModel.status === ModelStatus.processing && currentModel.findingSuggestions) {
      return { status: 'processing_model', message: 'Training model' };
    }

    if (currentModel.status === ModelStatus.processing && !currentModel.findingSuggestions) {
      return { status: 'cancel', message: 'Canceling...' };
    }

    if (currentModel.status === ModelStatus.failed) {
      return { status: 'failed', message: 'Failed' };
    }

    if (currentModel.status === ModelStatus.ready && currentModel.findingSuggestions) {
      const suggestionStatus = await this.getSuggestionsStatus(extractorId, currentModel);

      // `>=`, not `===`, to match the find loop's own termination test. `processed` is a count
      // query while the batch is drawn per entity or file, and one of those can yield several
      // suggestion rows, so the count can step over an odd remainder without landing on it.
      // The loop then stops and nothing is left to advance the count — `===` reported that as
      // "finding suggestions" for as long as the run flag stayed set.
      if (suggestionStatus.total != null && suggestionStatus.processed >= suggestionStatus.total) {
        // If auto-accept is enabled for this process run, transition status to
        // processing_auto_accept instead of ready to avoid UI flicker and clearly
        // indicate the next phase. Provide progress snapshot if available.
        const isAutoAcceptEnabled = !!currentModel.processRun?.autoAccept?.enabled;
        if (isAutoAcceptEnabled) {
          const autoAcceptProcessed = currentModel.processRun?.autoAcceptProgress?.processed || 0;
          const autoAcceptTotal = currentModel.processRun?.autoAcceptProgress?.total || 0;
          return {
            status: 'processing_auto_accept',
            message: 'Accepting suggestions',
            data:
              autoAcceptTotal > 0
                ? { processed: autoAcceptProcessed, total: autoAcceptTotal }
                : undefined,
          };
        }
        return { status: 'ready', message: 'Ready' };
      }

      return {
        status: 'processing_suggestions',
        message: 'Finding suggestions',
        data: suggestionStatus,
      };
    }

    return { status: 'ready', message: 'Ready' };
  };

  stopModel = async (extractorId: ObjectIdSchema) => {
    const model = await ixmodels.markReady(extractorId);

    if (!model) {
      return { status: 'error', message: 'No model found' };
    }

    return { status: 'ready', message: 'Ready' };
  };

  /**
   * User-initiated cancel, as opposed to `stopModel`, which the run's own completion and failure
   * paths use. The ML service has no cancel protocol — nothing can call a dispatched task back —
   * so cancelling means making the run stop affecting this tenant's data: release the model, drop
   * the run configuration, and release the rows the run had marked in flight. `processResults`
   * then discards whatever the service eventually returns for it.
   *
   * `processRun` is cleared here and not in `stopModel` on purpose: the completion path still has
   * to read `processRun.autoAccept` after the find phase ends.
   */
  cancelModel = async (extractorId: ObjectIdSchema) => {
    const model = await ixmodels.markReady(extractorId);

    if (!model) {
      return { status: 'error', message: 'No model found' };
    }

    await ixmodels.unsetProcessRun(extractorId.toString());
    await suggestionsDao().markProcessingAsObsolete(extractorId);

    return { status: 'ready', message: 'Ready' };
  };

  startAutoAcceptIfEnabled = async (extractorId: string): Promise<boolean> => {
    const tenant = tenants.current();
    const model = await ixmodels.getByExtractorId(new ObjectId(extractorId));
    if (!model) {
      return false;
    }
    const autoAccept = model?.processRun?.autoAccept;
    if (!autoAccept?.enabled) return false;

    // Treat auto-accept as part of the active process run: keep findingSuggestions=true
    // so the status endpoint does not report 'ready' between phases and to avoid
    // concurrent process triggers while acceptance is running.
    try {
      await ixmodels.startFindingSuggestions(new ObjectId(extractorId));
    } catch (_) {
      /* empty */
    }

    emitToTenantAdminsAndEditors(
      tenant.name,
      'ix_model_status',
      extractorId,
      'processing_auto_accept'
    );

    const dispatcher = ExecutionContext.jobsDispatcher;
    const { job } = await AcceptSuggestionsFactory.createDefault();
    const userId = model?.processRun?.initiatorUserId;
    await dispatcher.dispatch(job.constructor as any, {
      extractorId,
      userId,
    });
    return true;
  };

  processResults = async (_message: IXResultsMessage): Promise<void> => {
    // TaskManager already opens runInJobContext; do not wrap tenants.run / ExecutionContext.run here.
    const message: InternalIXResultsMessage = {
      ..._message,
      params: { ..._message.params, id: new ObjectId(_message.params!.id) },
    };

    const currentModel = await ixmodels.getByExtractorId(message.params!.id);

    try {
      if (message.task === 'create_model' && message.success) {
        await IXServices.saveModelProcess(message.params!.id, ModelStatus.ready, {
          computeTotalSuggestions: true,
        });

        const updatedModel = await ixmodels.getByExtractorId(message.params!.id);

        await this.updateSuggestionStatus(message, updatedModel!);
      }

      if (!message.success) {
        await this.handleFailedStatus(message, currentModel);
        return;
      }

      if (message.task === 'suggestions') {
        // A run only clears `findingSuggestions` when it is cancelled or already over, so
        // reaching here without it means these results belong to a run that no longer exists.
        // Writing them is what made "Cancel" a lie: the batch already in flight landed anyway.
        // Discard it, release anything the run had left marked in flight, and stop.
        if (!currentModel?.findingSuggestions) {
          await suggestionsDao().markProcessingAsObsolete(message.params!.id);

          emitToTenantAdminsAndEditors(
            message.tenant,
            'ix_model_status',
            _message.params!.id,
            'ready',
            'Canceled'
          );
          return;
        }

        await this.saveSuggestionsManager(message);
        await this.updateSuggestionStatus(message, currentModel!);

        // If a process run requested auto-accept and the find phase just completed,
        // emit transition to auto-accept and dispatch the accept job. Do not emit 'ready'.
        const freshModel = await ixmodels.getByExtractorId(message.params!.id);
        const autoAccept = freshModel?.processRun?.autoAccept;
        if (autoAccept?.enabled && freshModel?.totalSuggestionsToFind != null) {
          const status = await this.getSuggestionsStatus(message.params!.id, freshModel);
          if (status.processed >= freshModel.totalSuggestionsToFind) {
            await this.startAutoAcceptIfEnabled(message.params!.id.toString());
            return;
          }
        }
      }

      const updatedModel = await ixmodels.getByExtractorId(message.params!.id);
      if (!updatedModel!.findingSuggestions) {
        emitToTenantAdminsAndEditors(
          message.tenant,
          'ix_model_status',
          _message.params!.id,
          'ready',
          'Canceled'
        );
        return;
      }
    } catch (_) {
      await this.handleFailedStatus(message, currentModel);
    }

    await this.getSuggestions(message.params!.id);
  };
}

export { InformationExtraction, defaultTrainingLanguage };
export type {
  IXResultsMessage,
  InternalIXResultsMessage,
  CommonSuggestion,
  TextSelectionSuggestion,
  ValuesSelectionSuggestion,
  RawSuggestion,
  MaterialsData,
  CommonMaterialsData,
  IXTaskManager,
  TaskParameters,
  PropertySourceMaterials,
};
