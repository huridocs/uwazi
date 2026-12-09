import type { NextFunction, Request, Response } from 'express';
import { ErrorStatusMapping } from './ErrorStatusMapping.js';
import type { ErrorStatusMappings } from './ErrorStatusMapping.js';

type Handler = (req: Request, res: Response, next: NextFunction) => unknown;

/**
 * `@MapErrors` for V1 routes, which have no controller: wraps the route handler and decides the
 * HTTP status of the contract errors it throws.
 *
 * @example
 * app.get('/api/thing', mapErrors([[ThingNotFound, 404]], async (req, res) => { ... }));
 */
export const mapErrors =
  (mappings: ErrorStatusMappings, handler: Handler) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      return await handler(req, res, next);
    } catch (error) {
      ErrorStatusMapping.assign(error, mappings);
      throw error;
    }
  };
