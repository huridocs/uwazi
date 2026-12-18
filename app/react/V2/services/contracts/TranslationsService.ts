import type { ClientTranslationSchema } from '#app/istore.js';
import type { LanguageISO6391 } from '#shared/types/commonTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { ServiceRequestOptions } from './ServiceRequestOptions.js';

type TranslationEntry = {
  key: string;
  value: string;
  language: LanguageISO6391;
  context: { id: string; label: string; type: string };
};

type TranslationsQuery = {
  context?: string;
};

/** @deprecated Use TranslationsQuery — kept for ServerTranslationsService. */
type LegacyTranslationsQuery = TranslationsQuery;

/**
 * Translations domain service.
 *
 * Standard reads: `getAll` (language-row DTO via GET /api/translations; SSR via api-client).
 * Standard writes: `save` (HTTP only — api-client is SSR/read-only by design; import stays on
 * `#V2/api/translations` until wired).
 */
interface TranslationsService {
  getAll(
    query?: TranslationsQuery,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientTranslationSchema[]>>;
  save(
    translations: ClientTranslationSchema[],
    contextId: string,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientTranslationSchema[]>>;
}

export type { TranslationsService, TranslationEntry, TranslationsQuery, LegacyTranslationsQuery };
