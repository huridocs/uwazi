import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import type { EntityChangesProps } from '#api/core/domain/entity/EntityChanges.js';

type SyncRelationshipsParams = {
  sharedId: string;
  targetLanguage: LanguageISO6391;
  templateId: string;
};

type CleanupEntityParams = {
  sharedIds: string[];
};

type PDFPostProcessParams = {
  documentId: string;
};

type TemplatePostProcessParams = {
  entitiesIds: string[];
  templateId: string;
  language: string;
  modifiedRelationshipsProps: string[];
  newGeneratedIdProps: string[];
  deletedProperties: string[];
  renamedProperties: { [oldName: string]: string };
  fullReindex: boolean;
  resaveForFilterChange: boolean;
};

type DenormalizeThesaurusParams = {
  thesaurusId: string;
  valueIds: string[];
};

type DenormalizeRelationshipsParams = {
  sharedIds: string[];
  /** What changed in each entity, so the job can skip those no referencer copies from. */
  changes: EntityChangesProps[];
};

type CloneLanguageEntitiesParams = {
  pairs: { from: LanguageISO6391; to: LanguageISO6391 }[];
};

type DeleteLanguageEntitiesParams = {
  language: LanguageISO6391;
};

type SendWelcomeEmailParams = {
  domain: string;
  userId: string;
};

type SendPasswordRecoveryEmailParams = {
  userId: string;
  domain: string;
  key: string;
};

type SendAccountLockedEmailParams = {
  userId: string;
  domain: string;
  unlockCode: string;
};

interface Dispatcher {
  syncRelationships(items: SyncRelationshipsParams[]): Promise<void>;
  cleanupEntities(chunks: CleanupEntityParams[]): Promise<void>;
  postProcessPDFs(items: PDFPostProcessParams[]): Promise<void>;
  deleteFilesFromStorage(paths: string[]): Promise<void>;
  postProcessTemplateEntities(
    callback: (dispatch: (params: TemplatePostProcessParams) => void) => void | Promise<void>
  ): Promise<void>;
  denormalizeThesaurus(params: DenormalizeThesaurusParams): Promise<void>;
  denormalizeRelationships(params: DenormalizeRelationshipsParams): Promise<void>;
  cloneLanguageEntities(params: CloneLanguageEntitiesParams): Promise<void>;
  deleteLanguageEntities(params: DeleteLanguageEntitiesParams): Promise<void>;
  sendWelcomeEmail(params: SendWelcomeEmailParams): Promise<void>;
  sendPasswordRecoveryEmail(params: SendPasswordRecoveryEmailParams): Promise<void>;
  sendAccountLockedEmail(params: SendAccountLockedEmailParams): Promise<void>;
}

export type {
  Dispatcher,
  SyncRelationshipsParams,
  CleanupEntityParams,
  PDFPostProcessParams,
  TemplatePostProcessParams,
  DenormalizeThesaurusParams,
  DenormalizeRelationshipsParams,
  CloneLanguageEntitiesParams,
  DeleteLanguageEntitiesParams,
  SendPasswordRecoveryEmailParams,
  SendAccountLockedEmailParams,
};
