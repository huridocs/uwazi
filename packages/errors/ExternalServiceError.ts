type ExternalServiceErrorInit = {
  cause: unknown;
  retryAfterMs?: number;
  /**
   * Stable identifier, and with a `template` the key it is translated under. HTTP clients get it
   * only with its text; without one they get `service_unavailable` and a generic text.
   */
  code?: string;
  /** English text for the user. Without it they get a generic one. */
  template?: string;
};

/**
 * A service we depend on failed in a way that may pass: a timeout, a refused connection, its 5xx
 * or 429. Thrown only by outbound adapters, wrapping the original as `cause`. A 4xx from the
 * service means we sent it something wrong — that is our bug, so it stays a native error.
 */
class ExternalServiceError extends Error {
  readonly service: string;

  readonly code: string;

  readonly template?: string;

  readonly retryAfterMs?: number;

  constructor(
    service: string,
    { cause, retryAfterMs, code = 'service_unavailable', template }: ExternalServiceErrorInit
  ) {
    super(template ?? `External service "${service}" is unavailable`, { cause });
    this.name = new.target.name;
    this.service = service;
    this.code = code;
    this.template = template;
    this.retryAfterMs = retryAfterMs;
  }
}

export { ExternalServiceError };
