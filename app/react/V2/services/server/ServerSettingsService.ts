import type { ServerApiClient } from '#api-client';
import type { ClientSettings, ClientSettingsLinkSchema } from '#app/apiResponseTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { SettingsService } from '../contracts/SettingsService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

const createServerSettingsService = (api: ServerApiClient): SettingsService => ({
  get: async (
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientSettings | undefined>> => {
    try {
      const settings = await api.settings.get();
      return [settings as ClientSettings];
    } catch (e) {
      return [undefined, toServiceError(e)];
    }
  },

  getLinks: async (
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientSettingsLinkSchema[] | undefined>> => {
    try {
      const links = await api.settings.getLinks();
      return [(links ?? undefined) as ClientSettingsLinkSchema[] | undefined];
    } catch (e) {
      return [undefined, toServiceError(e)];
    }
  },

  save: async () => notImplemented<ClientSettings | undefined>(),

  saveLinks: async () => notImplemented<ClientSettings | undefined>(),
});

export { createServerSettingsService };
