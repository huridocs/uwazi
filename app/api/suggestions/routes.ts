import { Application, Request, Response } from 'express';
import { ObjectId } from 'mongodb';

import { Suggestions } from '#api/suggestions/suggestions.js';
import { InformationExtraction } from '#api/services/informationextraction/InformationExtraction.js';
import { validateAndCoerceRequest } from '#api/utils/validateRequest.js';
import { needsAuthorization } from '#api/auth/index.js';
import { parseQuery } from '#api/utils/parseQueryMiddleware.js';
import { SuggestionsQueryFilterSchema } from '#shared/types/suggestionSchema.js';
import { objectIdSchema } from '#shared/types/commonSchemas.js';
import {
  IXAggregationQuery,
  IXSuggestionAggregation,
  IXSuggestionsQuery,
} from '#shared/types/suggestionType.js';
import { handleError } from '#api/utils/index.js';
import { mapErrors } from '#api/core/infrastructure/express/errors/mapErrors.js';
import { ModelNotReadyError } from '#api/services/informationextraction/errors.js';
import { serviceMiddleware } from './serviceMiddleware.js';
import { GetSuggestionsForTableQueryFactory } from './infrastructure/GetSuggestionsForTableQueryFactory.js';
import { ProcessSuggestionsController } from './adapters/ProcessSuggestionsController.js';
import { TrainingSetController } from './adapters/TrainingSetController.js';

const IX = new InformationExtraction();

function extractorIdRequestValidation(root = 'body') {
  return validateAndCoerceRequest({
    type: 'object',
    properties: {
      [root]: {
        type: 'object',
        additionalProperties: false,
        required: ['extractorId'],
        properties: {
          extractorId: { type: 'string' },
        },
      },
    },
  });
}

export const suggestionsRoutes = (app: Application) => {
  app.get(
    '/api/suggestions/',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    parseQuery,
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          required: ['filter'],
          properties: {
            filter: SuggestionsQueryFilterSchema,
            page: {
              type: 'object',
              properties: {
                number: { type: 'number', minimum: 1 },
                size: { type: 'number', minimum: 1, maximum: 500 },
              },
            },
            sort: {
              type: 'object',
              properties: {
                property: { type: 'string' },
                order: { type: 'string', enum: ['asc', 'desc'] },
              },
            },
          },
        },
      },
    }),
    async (
      req: Request & {
        query: IXSuggestionsQuery;
      },
      res: Response
    ) => {
      const query = GetSuggestionsForTableQueryFactory.default();

      const result = await query.execute({
        extractorId: req.query.filter.extractorId.toString(),
        filter: req.query.filter.customFilter,
        sort: req.query.sort,
        pagination: req.query.page,
      });

      res.json(result);
    }
  );

  app.get(
    '/api/suggestions/aggregation',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    parseQuery,
    validateAndCoerceRequest({
      type: 'object',
      definitions: { objectIdSchema },
      properties: {
        query: {
          type: 'object',
          additionalProperties: false,
          required: ['extractorId'],
          properties: {
            extractorId: objectIdSchema,
          },
        },
      },
    }),
    async (
      req: Request & {
        query: IXAggregationQuery;
      },
      res: Response<IXSuggestionAggregation>
    ) => {
      const { extractorId } = req.query;
      const aggregation = await Suggestions.aggregate(extractorId);
      res.json(aggregation);
    }
  );

  app.post(
    '/api/suggestions/stop',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    extractorIdRequestValidation('body'),
    async (req, res, _next) => {
      const status = await IX.cancelModel(ObjectId.createFromHexString(req.body.extractorId));
      res.json(status);
    }
  );

  app.post(
    '/api/suggestions/train',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['extractorId'],
          properties: {
            extractorId: { type: 'string' },
            suggestionsToFind: { type: 'number', minimum: 0 },
            options: {
              type: 'object',
              additionalProperties: false,
              properties: {
                samplePolicy: {
                  type: 'string',
                  enum: ['only_marked', 'marked_plus_labeled'],
                },
              },
            },
          },
        },
      },
    }),
    // A run already in flight is a conflict the user can act on, not a server failure (F52).
    mapErrors([[ModelNotReadyError, 409]], async (req, res) => {
      const { extractorId, suggestionsToFind, options } = req.body;
      const output = await IX.trainModel(
        ObjectId.createFromHexString(extractorId),
        suggestionsToFind,
        options
      );
      res.status(202).json(output);
    })
  );

  app.post(
    '/api/suggestions/process',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    ProcessSuggestionsController.createHandler()
  );

  app.post(
    '/api/suggestions/training-set',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    TrainingSetController.createHandler()
  );

  app.post(
    '/api/suggestions/status',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    extractorIdRequestValidation('body'),
    async (req, res, _next) => {
      const status = await IX.status(ObjectId.createFromHexString(req.body.extractorId));
      res.json(status);
    }
  );

  app.post(
    '/api/suggestions/accept',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['suggestions'],
          properties: {
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['_id', 'sharedId', 'entityId'],
                properties: {
                  _id: objectIdSchema,
                  sharedId: { type: 'string' },
                  entityId: { type: 'string' },
                  addedValues: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  removedValues: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    }),
    async (req, res, _next) => {
      const { suggestions } = req.body;

      res.status(202).json({ success: true });

      Suggestions.accept(suggestions)
        .then(() => req.emitToSessionSocket('ACCEPT_SUGGESTION_SUCCESS'))
        .catch(e => {
          const error = handleError(e);
          // `handleError` deletes `message` for generic errors and puts the text in `error`
          // (see simplifyError), so reading only `message` emitted `undefined` for every
          // acceptance failure that was not a mongoose cast error.
          req.emitToSessionSocket('ACCEPT_SUGGESTION_ERROR', error.message || error.error);
        });
    }
  );
};
