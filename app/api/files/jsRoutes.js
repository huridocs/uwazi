import cors from 'cors';
import proxy from 'express-http-proxy';
import { UploadMiddleware } from '#api/core/infrastructure/express/middlewares/UploadMiddleware.js';
import { EntityFacade } from '#api/core/infrastructure/facades/EntitiesFacade.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { EntitiesDAOFactory } from '#api/core/infrastructure/factories/EntitiesDAOFactory.js';
import { permissionsContext } from '#api/permissions/permissionsContext.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { UsersDirectoryFactory } from '#api/core/infrastructure/factories/UsersDirectoryFactory.js';
import { publicAPIMiddleware } from '../auth/publicAPIMiddleware.js';
import { mapErrors } from '#api/core/infrastructure/express/errors/mapErrors.js';
import {
  PublicEntityIdNotAllowed,
  PublicFormDestinationNotConfigured,
  PublicTemplateNotAllowed,
} from './publicFormErrors.js';
import { User } from '#api/users.v2/model/User.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';

const getPublicUser = async () => {
  const result = await UsersDirectoryFactory.default().getPublicUser();

  if (result.isError()) {
    throw new Error('Public user not configured. Migration required.');
  }

  return result.getData();
};

const publicEntityErrors = [
  [PublicEntityIdNotAllowed, 403],
  [PublicTemplateNotAllowed, 403],
];

const routes = app => {
  const corsOptions = {
    origin: true,
    methods: 'POST',
    credentials: true,
    optionsSuccessStatus: 200,
  };

  app.options('/api/public', cors(corsOptions));
  app.post(
    '/api/public',
    cors(corsOptions),
    async (req, res, next) =>
      new UploadMiddleware(LoggerFactory.default()).multiple()(req, res, next),
    publicAPIMiddleware,
    (req, _res, next) => {
      try {
        req.body.entity = JSON.parse(req.body.entity);
      } catch (err) {
        next(err);
        return;
      }
      next();
    },
    mapErrors(publicEntityErrors, async (req, res, next) => {
      const allowedPublicTemplates =
        (await SettingsDataSourceFactory.default().readAllowedPublicTemplates()) ?? [];
      const { entity } = req.body;

      if (entity._id) {
        throw new PublicEntityIdNotAllowed();
      }

      if (!allowedPublicTemplates || !allowedPublicTemplates.includes(entity.template)) {
        throw new PublicTemplateNotAllowed();
      }

      try {
        const userForContext = req.user || (await getPublicUser());

        if (!req.user) {
          req.user = userForContext;
        }

        permissionsContext.setUserInContext(userForContext);
        ExecutionContext.actor = User.createFrom(userForContext);

        const result = await EntityFacade.create(entity, req.language, {
          inputFiles: req.inputFiles,
        });

        const [entityWithFiles] = await EntitiesDAOFactory.default({
          user: User.createFrom(userForContext),
        }).find({ language: req.language, sharedId: result.sharedId }, { withFiles: true });

        res.json(entityWithFiles);
      } catch (error) {
        next(error);
      }
    })
  );

  app.post('/api/remotepublic', async (req, res, next) => {
    const publicFormDestination =
      await SettingsDataSourceFactory.default().readPublicFormDestination();

    if (!publicFormDestination) {
      throw new PublicFormDestinationNotConfigured();
    }

    proxy(publicFormDestination, {
      limit: '500mb',
      proxyReqPathResolver() {
        return '/api/public';
      },
      proxyReqOptDecorator(proxyReqOpts) {
        const { tenant, cookie, ...headers } = proxyReqOpts.headers;
        return {
          ...proxyReqOpts,
          headers: { ...headers },
        };
      },
    })(req, res, next);
  });
};

export default routes;
export { routes };
