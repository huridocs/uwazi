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
 * Standard reads: `getAll` (language-row / legacy DTO via GET /api/translations).
 * Writes stay on HTTP via `#V2/api/translations` (post / import) — not on this contract.
 */
interface TranslationsService {
  getAll(
    query?: TranslationsQuery,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientTranslationSchema[]>>;
}

export type { TranslationsService, TranslationEntry, TranslationsQuery, LegacyTranslationsQuery };
