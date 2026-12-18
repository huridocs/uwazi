import type { ServerApiClient } from '#api-client';
import type { ClientTranslationSchema } from '#app/istore.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type {
  LegacyTranslationsQuery,
  TranslationEntry,
} from '../contracts/TranslationsService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

/**
 * SSR adapter: api-client covers reads only (getLegacy / getEntries).
 * Writes are not performed during SSR — `save` is not implemented here.
 */
const createServerTranslationsService = (api: ServerApiClient) => ({
  getLegacy: async (
    query: LegacyTranslationsQuery = {},
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientTranslationSchema[]>> => {
    try {
      const response = await api.translations.getLegacy(query);
      return [(response.rows ?? []) as unknown as ClientTranslationSchema[]];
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

  save: async (
    _translations: ClientTranslationSchema[],
    _contextId: string,
    _options?: ServiceRequestOptions
  ) => notImplemented<ClientTranslationSchema[]>(),
});

export { createServerTranslationsService };
