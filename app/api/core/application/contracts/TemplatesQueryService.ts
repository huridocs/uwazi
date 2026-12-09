import type { TemplateView } from './TemplateReadModels.js';

interface TemplatesQueryService {
  list(): Promise<TemplateView[]>;
  /** An unknown or malformed id is a miss, never an exception. */
  findById(id: string): Promise<TemplateView | undefined>;
  /** Templates with at least one property whose `content` is the thesaurus. */
  countByThesaurus(thesaurusId: string): Promise<number>;
}

export type { TemplatesQueryService };
