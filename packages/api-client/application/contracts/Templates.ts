import type { TemplateSchema } from '#shared/types/templateType.js';

/** GET /api/templates */
type TemplatesResponse = { rows: TemplateSchema[] };

/** GET /api/templates/:id — a missing template comes back as a 404 ServerApiError. */
type TemplateResponse = TemplateSchema;

export type { TemplatesResponse, TemplateResponse };
