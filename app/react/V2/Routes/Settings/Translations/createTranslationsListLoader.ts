import { IncomingHttpHeaders } from 'http';
import { LoaderFunction } from 'react-router';
import type { V2Services } from '#V2/services/types.js';
import { throwApiError } from '#V2/shared/errorUtils.js';

/**
 * Loader factory for the Translations settings list route.
 *
 * Does not import or default to any service implementation — the caller
 * (getRoutes, entry-server, or tests) injects the `V2Services` bundle.
 */
const createTranslationsListLoader =
  (services: V2Services) =>
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  async () => {
    const [translations, error] = await services.translations.getLegacy({}, { headers });
    if (error) throwApiError(error);
    return translations;
  };

export { createTranslationsListLoader };
