import type { Application } from 'express';
import { ValidationError } from '#errors';
import { mapErrors } from '#api/core/infrastructure/express/errors/mapErrors.js';
import { Preserve } from './preserve.js';

export const PreserveRoutes = (app: Application) => {
  app.post(
    '/api/preserve/',
    mapErrors([[ValidationError, 400]], async (req, res) => {
      const config = await Preserve.setup(req.language, req.user);
      res.json({ ...config });
    })
  );
};
