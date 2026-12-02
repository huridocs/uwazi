/* eslint-disable max-statements */
import urljoin from 'url-join';
import { UseCase } from '#api/core/libs/UseCase.js';
import { emitToTenantAdminsAndEditors } from '#api/socketio/setupSockets.js';
import { storage } from '#api/files/index.js';
import { ExternalCall } from '#errors';
import request from '#shared/JSONRequest.js';
import { IX_SERVICE } from './serviceName.js';
import { PropertySelectionSchema } from '#shared/types/commonTypes.js';
import { EnforcedWithId } from '#api/odm/index.js';
import { IXExtractorType } from '#shared/types/extractorType.js';
import { Suggestions } from '#api/suggestions/suggestions.js';
import {
  FileWithAggregation,
  NoFilesForTraining,
  propertyTypeIsWithoutPropertySelections,
} from './ixMaterials.js';
import { getPdfTrainingProcess } from './FetchMaterialsForTraining.js';
import { IXWebSocketEvents } from './WebSocketEvents.js';
import { CommonMaterialsData, MaterialsData } from './InformationExtraction.js';
import { IXTaskService } from './TaskService.js';
import ixmodels from './ixmodels.js';

type Input = {
  extractor: EnforcedWithId<IXExtractorType>;
};
type Output = any;

type Dependencies = {
  serviceUrl: string;
  tenantName: string;
  iXTaskService: IXTaskService;
};

type SendMaterialsToServiceInput = {
  file: FileWithAggregation;
  extractorId: string;
  propertyLabeledData: PropertySelectionSchema | undefined;
  propertyValue: FileWithAggregation['propertyValue'];
  propertyType: FileWithAggregation['propertyType'];
};

export class TrainModelForPDF implements UseCase<Input, Output> {
  constructor(private props: Dependencies) {}

  async execute({ extractor }: Input): Promise<Output> {
    try {
      const { process } = await getPdfTrainingProcess(extractor);
      const processedEntityIds: string[] = [];

      await process(async file => {
        const xmlName = file.segmentation.xmlname!;
        const xmlExists = await storage.fileExists(xmlName, 'segmentation');

        const propertyLabeledData = file.propertySelections?.find(
          (labeledData: any) => labeledData.name === extractor.property
        );
        const { propertyValue, propertyType } = file;

        const missingData = propertyTypeIsWithoutPropertySelections(propertyType)
          ? !propertyValue
          : false;

        if (!xmlExists || missingData) return;

        await this.sendXmlToService(xmlName, extractor._id.toString());

        await this.sendMaterialsToService({
          file,
          extractorId: extractor._id.toString(),
          propertyLabeledData,
          propertyValue,
          propertyType,
        });

        processedEntityIds.push(file.entity);
      });

      if (!processedEntityIds.length) {
        throw new NoFilesForTraining();
      }

      await Suggestions.markSuggestionsAsTrainingSamples(
        processedEntityIds,
        extractor._id.toString()
      );

      await this.props.iXTaskService.createModelTask({
        extractor,
      });
    } catch (e) {
      await ixmodels.stopTraining(extractor._id);

      emitToTenantAdminsAndEditors(this.props.tenantName, IXWebSocketEvents.ErrorTrainingModel, {
        message: e.message || 'An error occurred when sending Files for training',
      });

      throw e;
    }
  }

  private async sendXmlToService(xmlName: string, extractorId: string) {
    const fileContent = await storage.fileContents(xmlName, 'segmentation');
    const endpoint = 'xml_to_train';
    const url = urljoin(this.props.serviceUrl, endpoint, this.props.tenantName, extractorId);
    return ExternalCall.to(IX_SERVICE, async () => request.uploadFile(url, xmlName, fileContent));
  }

  private async sendMaterialsToService({
    file,
    extractorId,
    propertyLabeledData,
    propertyType,
    propertyValue,
  }: SendMaterialsToServiceInput) {
    let data: MaterialsData = {
      xml_file_name: file.segmentation.xmlname!,
      id: extractorId,
      tenant: this.props.tenantName,
      xml_segments_boxes: file.segmentation.segmentation?.paragraphs,
      page_width: file.segmentation.segmentation?.page_width,
      page_height: file.segmentation.segmentation?.page_height,
      useForTraining: !!file.useForTraining,
    };

    data = this.extendMaterialsWithLabeledData(
      propertyLabeledData,
      propertyValue,
      propertyType,
      file,
      data
    );

    await ExternalCall.to(IX_SERVICE, async () =>
      request.post(urljoin(this.props.serviceUrl, 'labeled_data'), data)
    );
  }

  // eslint-disable-next-line max-params, class-methods-use-this
  private extendMaterialsWithLabeledData(
    propertyLabeledData: PropertySelectionSchema | undefined,
    propertyValue: FileWithAggregation['propertyValue'],
    propertyType: FileWithAggregation['propertyType'],
    file: FileWithAggregation,
    _data: CommonMaterialsData
  ): MaterialsData {
    let data: MaterialsData = { ..._data, language_iso: file.language };

    const noPropertySelectionsData = propertyTypeIsWithoutPropertySelections(propertyType);

    if (!noPropertySelectionsData) {
      data = {
        ...data,
        label_text: propertyValue,
      };

      if (propertyLabeledData) {
        data = {
          ...data,
          label_segments_boxes: propertyLabeledData.selection?.selectionRectangles?.map(r => {
            const { page, ...rectangle } = r;
            return { ...rectangle, page_number: page };
          }),
        };
      }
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
  }
}
