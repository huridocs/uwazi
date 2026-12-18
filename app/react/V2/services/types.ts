import type { EntitiesService } from './contracts/EntitiesService.js';
import type { LanguagesService } from './contracts/LanguagesService.js';
import type { RelationshipTypesService } from './contracts/RelationshipTypesService.js';
import type { RelationshipsQueryService } from './contracts/RelationshipsQueryService.js';
import type { SearchService } from './contracts/SearchService.js';
import type { SettingsService } from './contracts/SettingsService.js';
import type { TemplatesService } from './contracts/TemplatesService.js';
import type { ThesaurusService } from './contracts/ThesaurusService.js';
import type { TranslationsService } from './contracts/TranslationsService.js';
import type { UserGroupsService } from './contracts/UserGroupsService.js';
import type { UsersService } from './contracts/UsersService.js';

interface V2Services {
  entities: EntitiesService;
  thesauri: ThesaurusService;
  templates: TemplatesService;
  users: UsersService;
  userGroups: UserGroupsService;
  relationshipTypes: RelationshipTypesService;
  relationshipsQuery: RelationshipsQueryService;
  search: SearchService;
  languages: LanguagesService;
  settings: SettingsService;
  translations: TranslationsService;
}

export type { V2Services };
