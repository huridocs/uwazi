import { ApiError } from '#shared/apiClient/index.js';
import { FetchResponseError } from '#shared/JSONRequest.js';
import type { ClientTranslationSchema } from '#app/istore.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import * as translationsApi from '#V2/api/translations/index.js';
import type { TranslationsService } from '../contracts/TranslationsService.js';

const toSaveError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }
  if (error instanceof FetchResponseError) {
    return new ApiError(error.message, {
      kind: 'http',
      status: error.status,
      detail: error.json?.prettyMessage ?? error.json?.message,
    });
  }
  if (error instanceof Error) {
    return new ApiError(error.message, { kind: 'http', status: 500 });
  }
  return new ApiError('Translations save failed', { kind: 'http', status: 500 });
};

const httpTranslationsService: TranslationsService = {
  getAll: async (query = {}, { headers } = {}) =>
    translationsApi.get(headers, query.context ? { context: query.context } : undefined),

  // Writes never go through api-client (SSR/read-only). Same path as the edit form action.
  save: async (
    translations,
    contextId,
    _options = {}
  ): Promise<ApiResponse<ClientTranslationSchema[]>> => {
    const result = await translationsApi.post(translations, contextId);
    if (Array.isArray(result)) {
      return [result];
    }
    return [undefined as never, toSaveError(result)];
  },
};

export { httpTranslationsService };
