import { httpServices } from '#V2/services/http/index.js';
import type { EntitiesService } from '#V2/services/contracts/EntitiesService.js';
import type { LanguagesService } from '#V2/services/contracts/LanguagesService.js';
import type { RelationshipTypesService } from '#V2/services/contracts/RelationshipTypesService.js';
import type { RelationshipsQueryService } from '#V2/services/contracts/RelationshipsQueryService.js';
import type { SearchService } from '#V2/services/contracts/SearchService.js';
import type { SettingsService } from '#V2/services/contracts/SettingsService.js';
import type { TemplatesService } from '#V2/services/contracts/TemplatesService.js';
import type { ThesaurusService } from '#V2/services/contracts/ThesaurusService.js';
import type { TranslationsService } from '#V2/services/contracts/TranslationsService.js';
import type { UserGroupsService } from '#V2/services/contracts/UserGroupsService.js';
import type { UsersService } from '#V2/services/contracts/UsersService.js';
import type { V2Services } from '#V2/services/types.js';

type TestServiceOverrides = {
  entities?: Partial<EntitiesService>;
  thesauri?: Partial<ThesaurusService>;
  templates?: Partial<TemplatesService>;
  users?: Partial<UsersService>;
  userGroups?: Partial<UserGroupsService>;
  relationshipTypes?: Partial<RelationshipTypesService>;
  relationshipsQuery?: Partial<RelationshipsQueryService>;
  search?: Partial<SearchService>;
  languages?: Partial<LanguagesService>;
  settings?: Partial<SettingsService>;
  translations?: Partial<TranslationsService>;
};

const createTestServices = (overrides?: TestServiceOverrides): V2Services => {
  const defaults = httpServices;

  if (!overrides) {
    return defaults;
  }

  return {
    entities: { ...defaults.entities, ...overrides.entities },
    thesauri: { ...defaults.thesauri, ...overrides.thesauri },
    templates: { ...defaults.templates, ...overrides.templates },
    users: { ...defaults.users, ...overrides.users },
    userGroups: { ...defaults.userGroups, ...overrides.userGroups },
    relationshipTypes: { ...defaults.relationshipTypes, ...overrides.relationshipTypes },
    relationshipsQuery: { ...defaults.relationshipsQuery, ...overrides.relationshipsQuery },
    search: { ...defaults.search, ...overrides.search },
    languages: { ...defaults.languages, ...overrides.languages },
    settings: { ...defaults.settings, ...overrides.settings },
    translations: { ...defaults.translations, ...overrides.translations },
  };
};

export { createTestServices };
export type { TestServiceOverrides };
