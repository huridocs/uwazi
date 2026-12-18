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

type LegacyTranslationsQuery = {
  context?: string;
};

/**
 * Translations domain service.
 *
 * Standard reads: `getLegacy`, `getEntries` (SSR client covers both).
 * Writes stay on HTTP via `#V2/api/translations` (post / import) — not on this contract.
 */
interface TranslationsService {
  getLegacy(
    query?: LegacyTranslationsQuery,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientTranslationSchema[]>>;
  getEntries(options?: ServiceRequestOptions): Promise<ApiResponse<TranslationEntry[]>>;
}

export type { TranslationsService, TranslationEntry, LegacyTranslationsQuery };
