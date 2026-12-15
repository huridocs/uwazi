import type { ClientSettings, ClientSettingsLinkSchema } from '#app/apiResponseTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { ServiceRequestOptions } from './ServiceRequestOptions.js';

/**
 * Settings domain service.
 *
 * Standard reads: `get`, `getLinks` (SSR client covers both).
 * Standard writes: `save`, `saveLinks` (HTTP only; include `version` from the last read).
 *
 * `ClientSettings.version` is the optimistic concurrency token from issue #10171: reads return
 * the current version, and saves must send it back so the server can refuse concurrent edits.
 */
interface SettingsService {
  get(options?: ServiceRequestOptions): Promise<ApiResponse<ClientSettings | undefined>>;
  getLinks(
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientSettingsLinkSchema[] | undefined>>;
  save(
    settings: ClientSettings,
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientSettings | undefined>>;
  saveLinks(
    links: ClientSettingsLinkSchema[],
    options?: ServiceRequestOptions
  ): Promise<ApiResponse<ClientSettings | undefined>>;
}

export type { SettingsService };
