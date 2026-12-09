import type { Application } from 'express';
import { CountEntitiesByTemplateController } from '#api/core/infrastructure/express/entity/CountEntitiesByTemplateController.js';

const entitiesRoutes = (app: Application) => {
  app.get('/api/v2/entities/count_by_template', CountEntitiesByTemplateController.createHandler());
};

export { entitiesRoutes };
