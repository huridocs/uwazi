import type { Request as ExpressRequest } from 'express';
import { serverApiClient } from '#api-client/server';
import type { UserSchema } from '#shared/types/userType.js';
import { httpServices } from '../http/index.js';
import type { V2Services } from '../types.js';
import { createServerLanguagesService } from './ServerLanguagesService.js';
import { createServerRelationshipTypesService } from './ServerRelationshipTypesService.js';
import { createServerSearchService } from './ServerSearchService.js';
import { createServerSettingsService } from './ServerSettingsService.js';
import { createServerTemplatesService } from './ServerTemplatesService.js';
import { createServerThesaurusService } from './ServerThesaurusService.js';
import { createServerTranslationsService } from './ServerTranslationsService.js';
import { createServerUserGroupsService } from './ServerUserGroupsService.js';
import { createServerUsersService } from './ServerUsersService.js';
import type { ServerServiceContext } from './types.js';

const buildContextFromRequest = (req: ExpressRequest): ServerServiceContext => {
  const { connection, ...headers } = req.headers;
  return {
    user: req.user as UserSchema | undefined,
    headers,
    language: req.language,
  };
};

const createServerServices = (req: ExpressRequest): V2Services => {
  const ctx = buildContextFromRequest(req);
  return {
    ...httpServices,
    thesauri: createServerThesaurusService(serverApiClient),
    templates: createServerTemplatesService(serverApiClient),
    users: createServerUsersService(serverApiClient),
    userGroups: createServerUserGroupsService(serverApiClient),
    relationshipTypes: createServerRelationshipTypesService(serverApiClient),
    search: createServerSearchService(ctx),
    languages: createServerLanguagesService(serverApiClient),
    settings: createServerSettingsService(serverApiClient),
    // api-client is SSR/read-only; map getLegacy → getAll and expose not-implemented save.
    translations: (() => {
      const serverTranslations = createServerTranslationsService(serverApiClient);
      return {
        getAll: async (
          query?: Parameters<(typeof serverTranslations)['getLegacy']>[0],
          options?: Parameters<(typeof serverTranslations)['getLegacy']>[1]
        ) => serverTranslations.getLegacy(query, options),
        save: serverTranslations.save,
      };
    })(),
  };
};

export { createServerServices, buildContextFromRequest };
