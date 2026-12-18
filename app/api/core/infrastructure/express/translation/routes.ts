import type { Application, Request } from 'express';

import { validation } from '#api/utils/index.js';
import { SetDefaultLanguageController } from '#api/core/infrastructure/express/language/SetDefaultLanguageController.js';
import { CSVLoader } from '#api/csv/index.js';
import { uploadMiddleware } from '#api/files/index.js';
import { LanguageISO6391Schema, languageSchema } from '#shared/types/commonSchemas.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { AddLanguageController } from '#api/core/infrastructure/express/language/AddLanguageController.js';
import { DeleteLanguageController } from '#api/core/infrastructure/express/language/DeleteLanguageController.js';
import { GetLanguagesController } from '#api/core/infrastructure/express/language/GetLanguagesController.js';
import needsAuthorization from '#api/auth/authMiddleware.js';
import { GetTranslationsController } from './GetTranslationsController.js';
import { GetTranslationEntriesController } from './GetTranslationEntriesController.js';
import { PopulateTranslationsController } from './PopulateTranslationsController.js';
import { GetSystemUITranslationDefaultController } from './GetSystemUITranslationDefaultController.js';
import { SaveTranslationsController } from './SaveTranslationsController.js';
import { SaveTranslationEntriesController } from './SaveTranslationEntriesController.js';

type UploadedFileRequest = Request & { file?: Express.Multer.File };
type DeleteTranslationRequest = Request & { query: { key: LanguageISO6391 } };

const registerPopulateRoutes = (app: Application) => {
  app.post(
    '/api/translations/populate',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          properties: {
            locale: { type: 'string' },
          },
          required: ['locale'],
        },
      },
      required: ['body'],
    }),
    PopulateTranslationsController.createHandler()
  );

  app.get(
    '/api/translations/defaultKey',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          properties: {
            locale: { type: 'string' },
            key: { type: 'string' },
          },
          required: ['locale', 'key'],
        },
      },
      required: ['query'],
    }),
    GetSystemUITranslationDefaultController.createHandler()
  );
};

const translationsRoutes = (app: Application) => {
  app.get('/api/translations', GetTranslationsController.createHandler());

  app.get('/api/languages', GetLanguagesController.createHandler());

  app.post(
    '/api/translations/import',
    needsAuthorization(),
    uploadMiddleware(),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          properties: {
            context: { type: 'string' },
          },
          required: ['context'],
        },
      },
    }),

    async (req: UploadedFileRequest, res, next) => {
      const uploadedFile = req.file;
      if (!uploadedFile) {
        throw new Error('File is not available on request object');
      }
      try {
        const { context } = req.body;
        const loader = new CSVLoader();
        const response = await loader.loadTranslations(uploadedFile.path, context);
        response.forEach(translation => {
          req.sockets.emitToCurrentTenant('translationsChange', translation);
        });
        res.json(response);
      } catch (e) {
        next(e);
      }
    }
  );

  app.post(
    '/api/translations',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            __v: { type: 'number' },
            locale: { type: 'string' },
            contexts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  _id: { type: 'string' },
                  id: { type: 'string' },
                  label: { type: 'string' },
                  type: { type: 'string' },
                  values: { type: 'object', additionalProperties: { type: 'string' } },
                },
              },
            },
          },
          required: ['locale', 'contexts'],
        },
      },
      required: ['body'],
    }),
    SaveTranslationsController.createHandler()
  );

  registerPopulateRoutes(app);

  app.post(
    '/api/translations/setasdeafult',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          properties: {
            key: LanguageISO6391Schema,
          },
          required: ['key'],
        },
      },
      required: ['body'],
    }),

    SetDefaultLanguageController.createHandler()
  );

  app.post(
    '/api/translations/languages',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: { type: 'array', items: languageSchema },
      },
    }),

    async (req, res) => {
      await new AddLanguageController({ request: req, response: res }).handleAsync();
    }
  );

  app.delete(
    '/api/translations/languages',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        key: LanguageISO6391Schema,
      },
    }),
    async (req: DeleteTranslationRequest, res) => {
      await new DeleteLanguageController({ request: req, response: res }).handleAsync();
    }
  );

  app.get('/api/v2/translations', GetTranslationEntriesController.createHandler());

  app.post(
    '/api/v2/translations',
    needsAuthorization(),
    validation.validateRequest({
      type: 'object',
      properties: {
        body: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              _id: { type: 'string' },
              language: { type: 'string' },
              key: { type: 'string' },
              value: { type: 'string' },
              context: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  type: { type: 'string' },
                },
                required: ['id', 'label', 'type'],
              },
            },
            required: ['language', 'key', 'value', 'context'],
          },
        },
      },
      required: ['body'],
    }),
    SaveTranslationEntriesController.createHandler()
  );
};

export { translationsRoutes };
