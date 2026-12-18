import { IncomingHttpHeaders } from 'http';
import { LoaderFunction, Params } from 'react-router';
import { advancedSort } from '#app/utils/advancedSort.js';
import { settingsAtom } from '#V2/atoms/settingsAtom.js';
import type { V2Services } from '#V2/services/types.js';
import { throwApiError } from '#V2/shared/errorUtils.js';
import { getStore } from '#shared/atomStore/index.js';

/**
 * Loader factory for the edit-translations settings route.
 *
 * Does not import or default to any service implementation — the caller
 * (getRoutes, entry-server, or tests) injects the `V2Services` bundle.
 * Writes (save / import) stay on the route action via `#V2/api/translations`.
 */
const createEditTranslationsLoader =
  (services: V2Services) =>
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  async ({ params }: { params: Params }) => {
    const query =
      params.context && typeof params.context === 'string' ? { context: params.context } : {};
    const [translations, error] = await services.translations.getLegacy(query, { headers });
    if (error) throwApiError(error);

    const settings = getStore().get(settingsAtom);
    const sortedTranslations = translations.map(language => {
      const sortedContexts = language.contexts.map(context => {
        const sortedContextKeys = advancedSort(Object.keys(context.values)) as string[];

        const sortedContext = sortedContextKeys.reduce((results, contextKey) => {
          const value = context.values[contextKey];
          return { ...results, [contextKey]: value };
        }, {});

        return { ...context, values: sortedContext };
      });

      return { ...language, contexts: sortedContexts };
    });

    return { translations: sortedTranslations, settings };
  };

export { createEditTranslationsLoader };
