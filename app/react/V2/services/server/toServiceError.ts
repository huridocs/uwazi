import { ServerApiError } from '#api-client';
import { ApiError } from '#shared/apiClient/ApiError.js';
import { toApiError } from '#shared/apiClient/index.js';

/** Maps SSR client / transport failures into the services `ApiError` shape. */
const toServiceError = (error: unknown): ApiError => {
  if (error instanceof ServerApiError) {
    return new ApiError(error.message, {
      kind: 'http',
      status: error.status,
      code: `HTTP_${error.status}`,
    });
  }

  return toApiError(error);
};

export { toServiceError };
