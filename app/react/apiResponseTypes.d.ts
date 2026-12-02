import { UserGroupSchema } from '#shared/types/userGroupType.js';
import { UserSchema } from '#shared/types/userType.js';
import {
  PreserveConfig,
  Settings,
  SettingsFilterSchema,
  SettingsLinkSchema,
} from '#shared/types/settingsType.js';
import { LanguageSchema } from '#shared/types/commonTypes.js';
import { ThesaurusSchema, ThesaurusValueSchema } from '#shared/types/thesaurusType.js';
import { TemplateSchema } from '#shared/types/templateType.js';

export interface GroupMemberSchema {
  refId: string;
  username: string;
}

export interface ClientUserGroupSchema extends Omit<UserGroupSchema, '_id' | 'members'> {
  _id?: string;
  members: GroupMemberSchema[];
}

export interface ClientUserSchema extends Omit<UserSchema, '_id' | 'groups'> {
  _id?: string;
  groups?: {
    _id: string;
    name: string;
  }[];
}

export interface ClientSettingsFilterSchema extends Omit<SettingsFilterSchema, '_id'> {
  _id?: string;
}

export interface ClientSublink extends Omit<ClientSettingsLinkSchema, 'sublinks'> {}

export interface ClientSettingsLinkSchema extends Omit<SettingsLinkSchema, '_id' | 'sublinks'> {
  _id?: string;
  sublinks?: ClientSublink[];
}

export interface ClientPreserveConfig extends Omit<PreserveConfig, 'config'> {
  config: {
    token: string;
    template: string;
    user?: string;
  }[];
}

export interface ClientLanguageSchema extends Omit<LanguageSchema, '_id'> {
  _id?: string;
}
export type Property = PropertySchema & {
  _id: string;
};

export type Template = TemplateSchema & {
  _id: string;
  commonProperties?: [Property, ...Property[]];
  properties?: Property[];
};

export interface ClientSettings extends Omit<
  Settings,
  '_id' | 'filters' | 'links' | 'features' | 'languages'
> {
  _id?: string;
  filters?: ClientSettingsFilterSchema[];
  languages?: ClientLanguageSchema[];
  links?: ClientSettingsLinkSchema[];
  features?: Omit<Settings['features'], 'preserve' | 'metadataExtraction'> & {
    preserve?: ClientPreserveConfig;
    ocr?: { url: string };
    metadataExtraction?: {
      url: string;
      templates?: {
        template: string;
        properties: string[];
      }[];
    };
    paragraphExtraction?: boolean;
    [k: string]: unknown | undefined;
  };
  themeCustomization?: boolean;
  /** Tenant opt-out. Effective theme and shell flags are resolved per request. */
  frontendv1?: boolean;
}

export interface ClientThesaurus extends Omit<ThesaurusSchema, '_id' | 'name' | 'values'> {
  _id: string;
  name: string;
  values: ClientThesaurusValue[];
}

export interface ClientThesaurusValue extends Omit<ThesaurusValueSchema, '_id'> {
  id?: string;
  label: string;
  values?: {
    id?: string;
    label: string;
    name?: string;
  }[];
}

export interface ClientRelationshipType {
  _id: string;
  name: string;
}
