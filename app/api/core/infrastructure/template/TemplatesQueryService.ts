import type { PropertySchema } from '#shared/types/commonTypes.js';

type TemplatePropertyView = Omit<PropertySchema, '_id'> & { _id?: string };

type TemplateView = {
  _id: string;
  name: string;
  color?: string;
  default: boolean;
  entityViewPage?: string;
  synced?: boolean;
  processing?: { active?: boolean; totalJobs?: number; completedJobs?: number };
  commonProperties: TemplatePropertyView[];
  properties: TemplatePropertyView[];
};

interface TemplatesQueryService {
  list(): Promise<TemplateView[]>;
  /** An unknown or malformed id is a miss, never an exception. */
  findById(id: string): Promise<TemplateView | undefined>;
  /** Templates with at least one property whose `content` is the thesaurus. */
  countByThesaurus(thesaurusId: string): Promise<number>;
}

export type { TemplatesQueryService, TemplateView, TemplatePropertyView };
