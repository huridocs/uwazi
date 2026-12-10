import type { Application } from 'express';
import { PageRequestScope } from '#api-client/server';
import { runWithStore } from '#shared/atomStore/server.store.js';
import { EntryServer } from './entry-server.js';

export const serverSideRender = (app: Application) => {
  app.get(/^\/(?!api(\/|$)).*$/, async (req, res, next) => {
    try {
      await PageRequestScope.run(req, async () => runWithStore(async () => EntryServer(req, res)));
    } catch (error) {
      next(error);
    }
  });
};
