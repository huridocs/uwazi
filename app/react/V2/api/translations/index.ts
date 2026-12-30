import { Params } from 'react-router';
import { IncomingHttpHeaders } from 'http';
import { api } from '#app/utils/api.js';
import { I18NApi } from '#app/I18N/index.js';
import { FetchResponseError } from '#shared/JSONRequest.js';
import { ClientTranslationSchema, ClientTranslationContextSchema } from '#app/istore.js';
import { RequestParams } from '#app/utils/RequestParams.js';
import { TranslationValue } from '#V2/shared/types.js';
import { httpRequest } from '#shared/superagent.js';
import { loadingProgressBar as loadingBar } from '#app/App/LoadingProgressBar.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import { apiClient } from '#V2/api/client.js';
import { requestHeaders } from '#V2/api/requestHeaders.js';
import type { LanguageISO6391 } from '#shared/types/commonTypes.js';

type TranslationEntry = {
  key: string;
  value: string;
  language: LanguageISO6391;
  context: { id: string; label: string; type: string };
};

type LegacyTranslationsResponse = { rows: ClientTranslationSchema[] };

const filterTranslationsByContext = (
  translations: ClientTranslationSchema[],
  contextId: string
): ClientTranslationSchema[] =>
  translations.map(language => {
    const contexts = language.contexts.filter(context => context.id === contextId);
    return { ...language, contexts };
  });

const legacyQueryFromParams = (params?: Params): { context?: string } => {
  if (!params?.context || typeof params.context !== 'string') {
    return {};
  }
  return { context: params.context };
};

/** GET /api/translations — returns language rows (unwraps `{ rows }`). */
const get = async (
  headers?: IncomingHttpHeaders,
  params?: Params
): Promise<ApiResponse<ClientTranslationSchema[]>> => {
  const [data, error] = await apiClient.getJson<LegacyTranslationsResponse>(
    'translations',
    legacyQueryFromParams(params),
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [data?.rows ?? []];
};

/** GET /api/v2/translations — flat translation entries. */
const getV2 = async (headers?: IncomingHttpHeaders): Promise<ApiResponse<TranslationEntry[]>> => {
  const [data, error] = await apiClient.getJson<TranslationEntry[]>(
    'v2/translations',
    {},
    { headers: requestHeaders(headers) }
  );

  if (error) {
    return [undefined as never, error];
  }

  return [data ?? []];
};

const post = async (
  updatedTranslations: ClientTranslationSchema[],
  contextId: string
): Promise<ClientTranslationSchema[]> => {
  try {
    const translations = await Promise.all(
      updatedTranslations.map(language => I18NApi.save(new RequestParams(language)))
    );
    return filterTranslationsByContext(translations, contextId);
  } catch (e) {
    return e;
  }
};

const postV2 = async (
  updatedTranslations: TranslationValue[],
  context: ClientTranslationContextSchema,
  headers?: IncomingHttpHeaders
): Promise<number | FetchResponseError> => {
  try {
    const translations = updatedTranslations.map(ut => ({
      ...ut,
      context: { id: context.id, label: context.label, type: context.type },
    }));
    const params = new RequestParams(translations, headers);
    const response = await api.post('v2/translations', params);
    return response.status;
  } catch (e) {
    return e;
  }
};

const importTranslations = async (
  file: File,
  contextId: string
): Promise<ClientTranslationSchema[]> => {
  loadingBar.start();
  try {
    const translations = (await httpRequest(
      'translations/import',
      { context: contextId },
      {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      file
    )) as ClientTranslationSchema[];
    return filterTranslationsByContext(translations, contextId);
  } catch (e) {
    return e;
  } finally {
    loadingBar.done();
  }
};

export { get, getV2, post, postV2, importTranslations };
export type { TranslationEntry };
