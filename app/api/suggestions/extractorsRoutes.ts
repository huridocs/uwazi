import { needsAuthorization } from '#api/auth/index.js';
import { Extractors } from '#api/services/informationextraction/ixextractors.js';
import { mapErrors } from '#api/core/infrastructure/express/errors/mapErrors.js';
import { IXValidationError } from '#api/services/informationextraction/IXValidationError.js';
import { parseQuery } from '#api/utils/index.js';
import { validateAndCoerceRequest } from '#api/utils/validateRequest.js';
import type { Application, Request, Response, NextFunction } from 'express';
import { ObjectId } from 'mongodb';
import { ensure } from '#shared/tsUtils.js';
import { serviceMiddleware } from './serviceMiddleware.js';

export const extractorsRoutes = (app: Application) => {
  app.post(
    '/api/ixextractors',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'property', 'source', 'templates'],
          properties: {
            name: { type: 'string' },
            property: { type: 'string' },
            source: {
              type: 'object',
              additionalProperties: false,
              properties: {
                pdf: { type: 'boolean' },
                property: { type: 'string' },
              },
            },
            templates: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    }),
    mapErrors([[IXValidationError, 422]], async (req, res) => {
      const created = await Extractors.create({
        name: req.body.name,
        source: req.body.source,
        property: req.body.property,
        templates: req.body.templates,
      });
      res.json(created);
    })
  );

  app.put(
    '/api/ixextractors',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'property', 'source', 'templates', '_id'],
          properties: {
            _id: { type: 'string' },
            name: { type: 'string' },
            property: { type: 'string' },
            source: {
              type: 'object',
              additionalProperties: false,
              properties: {
                pdf: { type: 'boolean' },
                property: { type: 'string' },
              },
            },
            templates: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    }),
    mapErrors([[IXValidationError, 422]], async (req, res) => {
      const updated = await Extractors.update({
        _id: req.body._id,
        name: req.body.name,
        source: req.body.source,
        property: req.body.property,
        templates: req.body.templates,
      });
      res.json(updated);
    })
  );

  app.delete(
    '/api/ixextractors',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    parseQuery,
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          additionalProperties: false,
          required: ['ids'],
          properties: { ids: { type: 'array', items: { type: 'string' } } },
        },
      },
    }),
    async (req: Request & { query: { ids: string[] } }, res: Response, _next: NextFunction) => {
      const extractorIds: string[] = ensure<string[]>(req.query.ids);
      await Extractors.delete(extractorIds);
      res.sendStatus(200);
    }
  );

  app.get(
    '/api/ixextractors',
    serviceMiddleware,
    needsAuthorization(['admin', 'editor']),
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
            },
          },
        },
      },
    }),
    async (req, res, _next) => {
      if (req.query.id) {
        // The endpoint has always answered with a list, even for a single id. `getById`
        // returns one extractor or nothing, so re-wrap to keep the response shape.
        const extractor = await Extractors.getById(new ObjectId(req.query.id as string));
        res.json(extractor ? [extractor] : []);
      } else {
        const extractors = await Extractors.get_all();
        res.json(extractors);
      }
    }
  );
};
