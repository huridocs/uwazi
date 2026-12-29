import { ExternalServiceError } from '#errors';

/**
 * What a client is told about a service that has no text of its own (S3, Elasticsearch…): it
 * does not name the service.
 */
class DependentServiceUnavailable extends ExternalServiceError {
  constructor(cause: ExternalServiceError) {
    super(cause.service, {
      cause,
      retryAfterMs: cause.retryAfterMs,
      code: 'service_unavailable',
      template: 'A dependent service is unavailable',
    });
  }
}

export { DependentServiceUnavailable };
