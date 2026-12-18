import type { ServerApiClient } from '#api-client';
import type { ClientTranslationSchema } from '#app/istore.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type {
  LegacyTranslationsQuery,
  TranslationEntry,
  TranslationsService,
} from '../contracts/TranslationsService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { toServiceError } from './toServiceError.js';

const createServerTranslationsService = (api: ServerApiClient): TranslationsService => ({
  getLegacy: async (
    query: LegacyTranslationsQuery = {},
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientTranslationSchema[]>> => {
    try {
      const response = await api.translations.getLegacy(query);
      return [(response.rows ?? []) as ClientTranslationSchema[]];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  getEntries: async (
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<TranslationEntry[]>> => {
    try {
      const entries = await api.translations.getEntries();
      return [entries as TranslationEntry[]];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },
});

export { createServerTranslationsService };
