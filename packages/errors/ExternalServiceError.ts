/**
 * A service we depend on failed in a way that may pass: a timeout, a refused connection, its 5xx
 * or 429. Thrown only by outbound adapters, wrapping the original as `cause`. A 4xx from the
 * service means we sent it something wrong — that is our bug, so it stays a native error.
 */
class ExternalServiceError extends Error {
  readonly service: string;

  readonly retryAfterMs?: number;

  constructor(service: string, { cause, retryAfterMs }: { cause: unknown; retryAfterMs?: number }) {
    super(`External service "${service}" is unavailable`, { cause });
    this.name = 'ExternalServiceError';
    this.service = service;
    this.retryAfterMs = retryAfterMs;
  }
}

export { ExternalServiceError };
