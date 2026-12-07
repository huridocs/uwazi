import type { ServerApiClient } from '#api-client';
import type { LanguageSchema } from '#shared/types/commonTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { LanguagesService } from '../contracts/LanguagesService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

const createServerLanguagesService = (api: ServerApiClient): LanguagesService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<LanguageSchema[]>> => {
    try {
      const languages = await api.languages.getAll();
      return [languages, undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  addLanguage: async () => notImplemented<void>(),

  deleteLanguage: async () => notImplemented<void>(),

  setDefaultLanguage: async () => notImplemented<unknown>(),

  populateTranslations: async () => notImplemented<unknown>(),
});

export { createServerLanguagesService };
