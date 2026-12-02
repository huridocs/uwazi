import { ObjectId } from 'mongodb';

import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { EntitiesDataSource } from '#api/core/application/contracts/EntitiesDataSource.js';
import { FilesDataSource } from '#api/core/application/contracts/FilesDataSource.js';
import { FileType } from '#api/core/domain/files/FileType.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { FileType as LegacyFileType } from '#shared/types/fileType.js';

import { PDFDocument } from '#api/core/domain/files/PDFDocument.js';
import { PXEntitiesStatusDataSource } from '../domain/PXEntitiesStatusDataSource.js';
import { EntityStatus } from '../domain/PXEntityStatusModel.js';
import { PXExtractorsDataSource } from '../domain/PXExtractorDataSource.js';
import { PXErrorCode, PXValidationError } from '../domain/PXValidationError.js';

type Dependencies = {
  entitiesStatusDS: PXEntitiesStatusDataSource;
  entitiesDS: EntitiesDataSource;
  settingsDS: SettingsDataSource;
  extractorsDS: PXExtractorsDataSource;
  filesDS: FilesDataSource;
};

type FileModel = {
  id: string;
  type: FileType;
  language?: LanguageISO6391;
  entity: string;
  status: Required<LegacyFileType['status']>;
};

export type PXEntityStatusManagerInput = {
  before: FileModel;
  after: FileModel;
};

export class PXEntityStatusManager {
  constructor(private dependencies: Dependencies) {}

  // eslint-disable-next-line max-statements
  async execute({ after, before }: PXEntityStatusManagerInput) {
    if (after.type !== 'document') {
      throw new PXValidationError({
        code: PXErrorCode.INVALID_FILE_TYPE,
        template: 'File with id of {sharedId} is not of the type Document',
        params: { sharedId: after.entity },
      });
    }

    if (after.status !== 'ready') {
      throw new PXValidationError({
        code: PXErrorCode.DOCUMENT_IS_NOT_READY_TO_BE_USED,
        template:
          'Document with id of {sharedId}, cannot be used to create a EntityStatus while is not processed',
        params: { sharedId: after.entity },
      });
    }

    if (before.language === after.language) {
      throw new PXValidationError({
        code: PXErrorCode.DOCUMENT_DO_NOT_HAVE_CHANGE_CRITERIA,
        template: 'Document with id of {sharedId} does not have a relevant change for EntityStatus',
        params: { sharedId: after.entity },
      });
    }

    const installedLanguages = (await this.dependencies.settingsDS.getInstalledLanguages()).map(
      l => l.key
    );

    if (!installedLanguages.includes(after.language!)) {
      throw new PXValidationError({
        code: PXErrorCode.DOCUMENT_DO_NOT_MEET_ENTITY_STATUS_CRITERIA,
        template:
          'Cannot manage EntityStatus for a Document language that does not belongs to UI Languages. sharedId: {sharedId}',
        params: { sharedId: after.entity },
      });
    }

    const entities = await this.dependencies.entitiesDS.getEntitiesBySharedIds([after.entity]);
    const [entity] = await entities.all();

    if (!entity) {
      throw new PXValidationError({
        code: PXErrorCode.CANNOT_MANAGE_ENTITY_STATUS_FOR_SOURCE_TEMPLATE_NOT_EXISTING,
        template:
          'Cannot manage EntityStatus for a source Entity that does not exist. sharedId: {sharedId}',
        params: { sharedId: after.entity },
      });
    }

    const extractor = await this.dependencies.extractorsDS.getBySourceTemplate(entity.template.id);

    if (!extractor) {
      throw new PXValidationError({
        code: PXErrorCode.CANNOT_MANAGE_ENTITY_STATUS_FOR_SOURCE_TEMPLATE_NOT_MATCHING_CRITERIA,
        template: 'Cannot manage EntityStatus for a source Entity that does not match Extractor',
      });
    }

    const entityStatus = await this.dependencies.entitiesStatusDS.getExisting({
      entitySharedId: entity.sharedId!,
      extractorId: extractor.id,
    });

    if (entityStatus) {
      const documentsInInstalledLanguages = (
        await this.dependencies.filesDS.getProcessedDocsForEntity(entity.sharedId!, {
          languages: installedLanguages,
        })
      ).reduce(
        (acc, file) => {
          const existingDocument = acc[file.language!];
          if (!existingDocument) {
            return { ...acc, [file.language!]: file };
          }

          const existingDocumentDate = new ObjectId(existingDocument.id).getTimestamp();
          const newDocumentDate = new ObjectId(file.id).getTimestamp();

          return {
            ...acc,
            [file.language!]: existingDocumentDate < newDocumentDate ? existingDocument : file,
          };
        },
        {} as Record<string, PDFDocument>
      );

      const isDocumentUsedForExtraction = Object.values(documentsInInstalledLanguages).some(
        d => d.id === after.id
      );

      if (!isDocumentUsedForExtraction) {
        return;
      }

      await this.dependencies.entitiesStatusDS.markAsObsolete(entityStatus.id);
    } else {
      await this.dependencies.entitiesStatusDS.createWithStatus({
        extractorId: extractor.id,
        entitySharedId: entity.sharedId!,
        status: EntityStatus.New,
      });
    }
  }
}
