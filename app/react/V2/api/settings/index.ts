import type { IncomingHttpHeaders } from 'http';
import type { ClientSettings, ClientSettingsLinkSchema } from '#app/apiResponseTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import { apiClient } from '#V2/api/client.js';
import { requestHeaders } from '#V2/api/requestHeaders.js';
import type { CollectionStats } from './types.js';

const get = async (
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<ClientSettings | undefined>> => {
  const [data, error] = await apiClient.getJson<ClientSettings>(
    'settings',
    {},
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined, error];
  }

  return [data];
};

const save = async (
  settings: ClientSettings,
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<ClientSettings | undefined>> => {
  const [data, error] = await apiClient.postJson<ClientSettings>('settings', settings, {
    headers: requestHeaders(headers),
  });

  if (error) {
    return [undefined, error];
  }

  return [data];
};

const getLinks = async (
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<ClientSettingsLinkSchema[] | undefined>> => {
  const [data, error] = await apiClient.getJson<ClientSettingsLinkSchema[] | undefined>(
    'settings/links',
    {},
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined, error];
  }

  return [data];
};

const saveLinks = async (
  links: ClientSettingsLinkSchema[],
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<ClientSettings | undefined>> => {
  const [data, error] = await apiClient.postJson<ClientSettings>('settings/links', links, {
    headers: requestHeaders(headers),
  });

  if (error) {
    return [undefined, error];
  }

  return [data];
};

const getStats = async (
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<CollectionStats | undefined>> => {
  const [data, error] = await apiClient.getJson<CollectionStats>(
    'stats',
    {},
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined, error];
  }

  return [data];
};

export { get, save, getLinks, saveLinks, getStats };
