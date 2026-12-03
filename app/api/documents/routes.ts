import type { Application, Request, Response } from 'express';

import { validateAndCoerceRequest } from '#api/utils/validateRequest.js';
import { mapErrors } from '#api/core/infrastructure/express/errors/mapErrors.js';
import { documents } from './documents.js';
import { DocumentNotFound, DocumentPageNotFound } from './errors.js';

export const documentRoutes = (app: Application) => {
  app.get(
    '/api/documents/page',
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            page: { type: 'number' },
          },
        },
      },
    }),

    mapErrors(
      [
        [DocumentNotFound, 404],
        [DocumentPageNotFound, 404],
      ],
      async (req: Request, res: Response) => {
        res.json({ data: await documents.page(req.query._id, req.query.page) });
      }
    )
  );

  app.get(
    '/api/documents/fulltext',
    validateAndCoerceRequest({
      type: 'object',
      properties: {
        query: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
          },
        },
      },
    }),

    mapErrors([[DocumentNotFound, 404]], async (req: Request, res: Response) => {
      res.json({ data: await documents.fullText(req.query._id) });
    })
  );
};
