import { AvailableLanguagesQueryServiceFactory } from '#api/core/infrastructure/factories/AvailableLanguagesQueryServiceFactory.js';
import { toApiError } from '#shared/apiClient/index.js';
import type { LanguageSchema } from '#shared/types/commonTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { LanguagesService } from '../contracts/LanguagesService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import type { ServerServiceContext } from './types.js';

const createServerLanguagesService = (_ctx: ServerServiceContext): LanguagesService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<LanguageSchema[]>> => {
    try {
      const languages = await AvailableLanguagesQueryServiceFactory.default().execute();
      return [languages, undefined];
    } catch (e) {
      return [undefined as never, toApiError(e)];
    }
  },

  addLanguage: async () => notImplemented<void>(),

  deleteLanguage: async () => notImplemented<void>(),

  setDefaultLanguage: async () => notImplemented<unknown>(),

  populateTranslations: async () => notImplemented<unknown>(),
});

export { createServerLanguagesService };
