import { IncomingHttpHeaders } from 'http';
import { LoaderFunction } from 'react-router';
import type { V2Services } from '#V2/services/types.js';
import { throwApiError } from '#V2/shared/errorUtils.js';

/**
 * Loader factory for the Languages settings route.
 *
 * Does not import or default to any service implementation — the caller
 * (getRoutes, entry-server, or tests) injects the `V2Services` bundle.
 */
const createLanguagesLoader =
  (services: V2Services) =>
  (headers?: IncomingHttpHeaders): LoaderFunction =>
  async () => {
    const [data, error] = await services.languages.getAll({ headers });
    if (error) throwApiError(error);
    return data;
  };

export { createLanguagesLoader };
