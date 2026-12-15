import * as settingsApi from '#V2/api/settings/index.js';
import type { SettingsService } from '../contracts/SettingsService.js';

const httpSettingsService: SettingsService = {
  get: async ({ headers } = {}) => settingsApi.get(headers),

  getLinks: async ({ headers } = {}) => settingsApi.getLinks(headers),

  save: async (settings, { headers } = {}) => settingsApi.save(settings, headers),

  saveLinks: async (links, { headers } = {}) => settingsApi.saveLinks(links, headers),
};

export { httpSettingsService };
