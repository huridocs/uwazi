import type { V2Services } from '../types.js';
import { httpEntitiesService } from './HttpEntitiesService.js';
import { httpLanguagesService } from './HttpLanguagesService.js';
import { httpRelationshipTypesService } from './HttpRelationshipTypesService.js';
import { httpRelationshipsQueryService } from './HttpRelationshipsQueryService.js';
import { httpSearchService } from './HttpSearchService.js';
import { httpSettingsService } from './HttpSettingsService.js';
import { httpTemplatesService } from './HttpTemplatesService.js';
import { httpThesaurusService } from './HttpThesaurusService.js';
import { httpTranslationsService } from './HttpTranslationsService.js';
import { httpUserGroupsService } from './HttpUserGroupsService.js';
import { httpUsersService } from './HttpUsersService.js';

const httpServices: V2Services = {
  entities: httpEntitiesService,
  thesauri: httpThesaurusService,
  templates: httpTemplatesService,
  users: httpUsersService,
  userGroups: httpUserGroupsService,
  relationshipTypes: httpRelationshipTypesService,
  relationshipsQuery: httpRelationshipsQueryService,
  search: httpSearchService,
  languages: httpLanguagesService,
  settings: httpSettingsService,
  translations: httpTranslationsService,
};

export {
  httpThesaurusService,
  httpTemplatesService,
  httpUsersService,
  httpUserGroupsService,
  httpRelationshipTypesService,
  httpRelationshipsQueryService,
  httpSearchService,
  httpLanguagesService,
  httpSettingsService,
  httpTranslationsService,
  httpServices,
};
