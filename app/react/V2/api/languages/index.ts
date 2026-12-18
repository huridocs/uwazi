import type { IncomingHttpHeaders } from 'http';
import type { LanguageISO6391, LanguageSchema } from '#shared/types/commonTypes.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import { apiClient } from '#V2/api/client.js';
import { requestHeaders } from '#V2/api/requestHeaders.js';

type LanguageInput = {
  key: LanguageISO6391;
  label: string;
};

const getAll = async (headers?: IncomingHttpHeaders): Promise<ApiResponse<LanguageSchema[]>> => {
  const [data, error] = await apiClient.getJson<LanguageSchema[]>(
    'languages',
    {},
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [data ?? []];
};

const addLanguage = async (
  languages: LanguageInput[],
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<void>> => {
  const [, error] = await apiClient.postJson<void>('translations/languages', languages, {
    headers: requestHeaders(headers),
  });

  if (error) {
    return [undefined as never, error];
  }

  return [undefined];
};

const deleteLanguage = async (
  key: LanguageISO6391 | string,
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<void>> => {
  const [, error] = await apiClient.deleteJson<void>(
    'translations/languages',
    { key },
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [undefined];
};

const setDefaultLanguage = async (
  key: LanguageISO6391 | string,
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<unknown>> => {
  const [data, error] = await apiClient.postJson<unknown>(
    'translations/setasdeafult',
    { key },
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [data];
};

const populateTranslations = async (
  locale: LanguageISO6391 | string,
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<unknown>> => {
  const [data, error] = await apiClient.postJson<unknown>(
    'translations/populate',
    { locale },
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [data];
};

type TranslationKeyDefaultResult = {
  locale: string;
  key: string;
  value: string;
};

/** Reads the shipped System UI CSV default for one key/locale. Does not write the DB. */
const getTranslationKeyDefault = async (
  locale: LanguageISO6391 | string,
  key: string,
  headers?: IncomingHttpHeaders
): Promise<ApiResponse<TranslationKeyDefaultResult>> => {
  const [data, error] = await apiClient.getJson<TranslationKeyDefaultResult>(
    'translations/defaultKey',
    { locale, key },
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [data];
};

export {
  getAll,
  addLanguage,
  deleteLanguage,
  setDefaultLanguage,
  populateTranslations,
  getTranslationKeyDefault,
};
export type { LanguageInput, TranslationKeyDefaultResult };
