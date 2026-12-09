import { ObjectId } from 'mongodb';
import { MigrationConfig } from '../MigrateCollectionToPostgres.js';
import { FilesRow } from '../../files/PostgresFilesRow.js';
import { FileDBO } from '#api/core/infrastructure/mongodb/files/schemas/FilesTypes.js';
import { PropertySelectionSchema } from '#shared/types/commonTypes.js';
import type { TableOfContent } from '#api/core/domain/files/domainTypes.js';
import { sanitizeForJsonb } from './sanitizeForJsonb.js';

export { sanitizeForJsonb };

export const FilesMigrationConfig: MigrationConfig = {
  mongoCollection: 'files',
  pgTable: 'files',
  mapDocument(doc: FileDBO): FilesRow {
    const _id = doc._id instanceof ObjectId ? doc._id.toHexString() : String(doc._id);

    return {
      _id,
      creationDate: doc.creationDate,
      filename: doc.filename,
      mimetype: doc.mimetype,
      originalname: doc.originalname || doc.filename,
      size: doc.size,
      type: doc.type,

      entity: doc.entity || null,
      status: doc.status || null,
      language: doc.language || null,
      totalPages: doc.totalPages ?? null,
      generatedToc: doc.generatedToc ?? null,
      fullText: sanitizeForJsonb(doc.fullText) as Record<string, string> | null,
      propertySelections: sanitizeForJsonb(doc.propertySelections) as
        PropertySelectionSchema[] | null,
      toc: sanitizeForJsonb(doc.toc) as TableOfContent[] | null,

      url: doc.url || null,
    };
  },
};
