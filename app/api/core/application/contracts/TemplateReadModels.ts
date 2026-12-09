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

export type { TemplateView, TemplatePropertyView };
