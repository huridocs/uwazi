import type { LanguageSchema } from '#shared/types/commonTypes.js';

/** GET /api/languages — raw array (not wrapped in `{ rows }`). */
type LanguagesResponse = LanguageSchema[];

export type { LanguagesResponse };
