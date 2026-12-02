/* eslint-disable max-statements */
import type { Application } from 'express';
import needsAuthorization from '#api/auth/authMiddleware.js';
import { DownloadFileController } from '#api/core/infrastructure/express/DownloadFileController.js';
import { DownloadThumbnailController } from '#api/imageThumbnails/infrastructure/http/DownloadThumbnailController.js';
import { EntityFileUploadController } from '#api/core/infrastructure/express/files/EntityFileUploadController.js';
import { FileDeleteController } from '#api/core/infrastructure/express/files/FileDeleteController.js';
import { UploadMiddleware } from '#api/core/infrastructure/express/middlewares/UploadMiddleware.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import entities from '#api/entities/index.js';
import { EntityDBO } from '#api/core/infrastructure/mongodb/entity/EntityDBO.js';
import { fileSchema } from '#shared/types/fileSchema.js';
import { FileType } from '#shared/types/fileType.js';
import { UserSchema } from '#shared/types/userType.js';
import { validation } from '../utils/index.js';
import { files } from './files.js';
import { MutateFileController } from '#api/core/infrastructure/express/files/MutateFileController.js';
import { FilesDAOFactory } from '#api/core/infrastructure/factories/FilesDAOFactory.js';
import { FileNotFound } from '#api/core/domain/files/errors.js';
import { mapErrors } from '#api/core/infrastructure/express/errors/mapErrors.js';
import { EntityNotFoundError } from '#api/core/domain/entity/errors.js';

const checkEntityPermission = async (
  file: FileType,
  user: UserSchema | undefined,
  level: 'read' | 'write' = 'read'
): Promise<boolean> => {
  if (['admin'].includes(user?.role || '')) return true;
  const fileInDB = (await FilesDAOFactory.default().getById(file._id!.toString())).getData(null);

  if (!fileInDB || (fileInDB.type === 'custom' && level === 'write')) {
    return false;
  }

  if (fileInDB.type === 'custom' && level === 'read') {
    return true;
  }

  const relatedEntities: EntityDBO[] = await entities.get(
    { sharedId: fileInDB.entity! },
    '_id, permissions',
    { withoutDocuments: true }
  );

  if (level === 'read') {
    return relatedEntities.length > 0;
  }

  return (
    relatedEntities.length > 0 &&
    relatedEntities.every(
      entity =>
        !!(entity.permissions || []).find(
          permission =>
            permission.refId.toString() === user?._id?.toString() && permission.level === 'write'
        )
    )
  );
};

const filterByEntityPermissions = async (fileList: FileType[]): Promise<FileType[]> => {
  const sharedIds = fileList.map(f => f.entity).filter((f): f is string => !!f);
  const allowedSharedIds = await entities
    .get({ sharedId: { $in: sharedIds } }, 'sharedId', {
      withoutDocuments: true,
    })
    .then((arr: { sharedId: string }[]) => new Set(arr.map(e => e.sharedId)));
  return fileList.filter(f => !f.entity || allowedSharedIds.has(f.entity));
};

export { checkEntityPermission };

export default (app: Application) => {
  app.post(
    '/api/files/upload/document',
    needsAuthorization(['admin', 'editor', 'collaborator']),
    async (req, res, next) => {
      await new UploadMiddleware(LoggerFactory.default()).singleUpload('document')(req, res, next);
    },
    async (req, res) => {
      req.emitToSessionSocket('conversionStart', req.body.entity);
      await EntityFileUploadController.forDocument()(req, res);
    }
  );

  app.post(
    '/api/files/upload/attachment',
    needsAuthorization(['admin', 'editor', 'collaborator']),
    async (req, res, next) => {
      await new UploadMiddleware(LoggerFactory.default()).singleUpload('attachment')(
        req,
        res,
        next
      );
    },
    async (req, res) => {
      await EntityFileUploadController.forAttachment()(req, res);
    }
  );

  app.post(
    '/api/files',
    needsAuthorization(['admin', 'editor', 'collaborator']),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: fileSchema,
      },
    }),
    MutateFileController.createHandler()
  );

  app.post(
    '/api/files/tocReviewed',
    needsAuthorization(['admin', 'editor', 'collaborator']),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          required: ['fileId'],
          properties: {
            fileId: { type: 'string' },
          },
        },
      },
    }),
    mapErrors(
      [
        [FileNotFound, 404],
        [EntityNotFoundError, 404],
      ],
      async (req, res) => {
        res.json(await files.tocReviewed(req.body.fileId));
      }
    )
  );

  app.get('/files/thumbnails/:filename', DownloadThumbnailController.customHandler());
  app.get('/files/:filename', DownloadFileController.customHandler(['document', 'attachment']));

  // Deprecated routes, keeping for Backwards compatibility
  app.use('/uploaded_documents/:fileName', (req, res) => {
    res.redirect(301, `/api/files/${req.params.fileName}`);
  });
  app.get('/api/attachments/download', async (req, res) => {
    res.redirect(301, `/api/files/${req.query.file}?download=true`);
  });
  app.get(
    '/api/files/:filename',
    DownloadFileController.customHandler(['custom', 'document', 'attachment', 'thumbnail'])
  );
  // Deprecated routes, keeping for Backwards compatibility

  app.delete(
    '/api/files',
    needsAuthorization(['admin', 'editor', 'collaborator']),
    FileDeleteController.createHandler()
  );

  app.get(
    '/api/files',
    needsAuthorization(['admin', 'editor', 'collaborator']),
    validation.validateRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          additionalProperties: false,
          properties: {
            _id: { type: 'string' },
            type: { type: 'string' },
          },
        },
      },
    }),
    async (req, res) => {
      const query: Record<string, unknown> = {};
      if (typeof req.query._id === 'string') {
        query._id = req.query._id;
      }
      if (typeof req.query.type === 'string') {
        query.type = req.query.type;
      }
      res.json(await filterByEntityPermissions(await FilesDAOFactory.default().getByQuery(query)));
    }
  );
};
