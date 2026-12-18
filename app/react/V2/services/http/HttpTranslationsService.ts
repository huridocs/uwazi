import * as translationsApi from '#V2/api/translations/index.js';
import type { TranslationsService } from '../contracts/TranslationsService.js';

const httpTranslationsService: TranslationsService = {
  getLegacy: async (query = {}, { headers } = {}) =>
    translationsApi.get(headers, query.context ? { context: query.context } : undefined),

  getEntries: async ({ headers } = {}) => translationsApi.getV2(headers),
};

export { httpTranslationsService };
