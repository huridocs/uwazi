import type { LanguageISO6391, LanguageSchema } from '#shared/types/commonTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { ServiceRequestOptions } from './ServiceRequestOptions.js';

type LanguageInput = {
  key: LanguageISO6391;
  label: string;
};

/**
 * Languages domain service.
 *
 * Standard reads: `getAll`.
 * Domain writes: `addLanguage`, `deleteLanguage`, `setDefaultLanguage`, `populateTranslations`.
 */
interface LanguagesService {
  getAll(options?: ServiceRequestOptions): Promise<ApiResponse<LanguageSchema[]>>;
  addLanguage(
    languages: LanguageInput[],
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<void>>;
  deleteLanguage(
    key: LanguageISO6391 | string,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<void>>;
  setDefaultLanguage(
    key: LanguageISO6391 | string,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<unknown>>;
  populateTranslations(
    locale: LanguageISO6391 | string,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<unknown>>;
}

export type { LanguagesService, LanguageInput };
