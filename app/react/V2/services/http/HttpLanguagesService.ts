import * as languagesApi from '#V2/api/languages/index.js';
import type { LanguagesService } from '../contracts/LanguagesService.js';

const httpLanguagesService: LanguagesService = {
  getAll: async ({ headers } = {}) => languagesApi.getAll(headers),

  addLanguage: async (languages, { headers } = {}) => languagesApi.addLanguage(languages, headers),

  deleteLanguage: async (key, { headers } = {}) => languagesApi.deleteLanguage(key, headers),

  setDefaultLanguage: async (key, { headers } = {}) =>
    languagesApi.setDefaultLanguage(key, headers),

  populateTranslations: async (locale, { headers } = {}) =>
    languagesApi.populateTranslations(locale, headers),
};

export { httpLanguagesService };
