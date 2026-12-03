const UNREACHABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  // superagent's timeout
  'ECONNABORTED',
  // fetch's timeouts and dropped sockets
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
]);

const UNREACHABLE_NAMES = new Set(['TimeoutError', 'ConnectionError', 'NoLivingConnectionsError']);

type ResponseHeaders = Headers | Record<string, string | undefined>;

/** Where superagent, fetch, the Elasticsearch client and the AWS SDK leave what they know. */
type CallError = {
  name?: string;
  code?: unknown;
  cause?: { code?: unknown };
  status?: number;
  statusCode?: number;
  $metadata?: { httpStatusCode?: number };
  headers?: ResponseHeaders;
  response?: { headers?: ResponseHeaders };
  $response?: { headers?: ResponseHeaders };
};

/**
 * Whether a failed call to another service may work later: no answer, a 5xx or a 429. Outbound
 * adapters use it to decide between an `ExternalServiceError` and the original error.
 */
class TransientFailure {
  static is(error: unknown): boolean {
    const { name, code, cause } = TransientFailure.read(error);
    const status = TransientFailure.statusOf(error);
    return (
      UNREACHABLE_CODES.has(String(code)) ||
      UNREACHABLE_CODES.has(String(cause?.code)) ||
      UNREACHABLE_NAMES.has(String(name)) ||
      (status !== undefined && (status >= 500 || status === 429))
    );
  }

  /** What the service asked for in `Retry-After`, when it gave a number of seconds. */
  static retryAfterMs(error: unknown): number | undefined {
    const { headers, response, $response } = TransientFailure.read(error);
    const value = TransientFailure.retryAfterOf(
      headers ?? response?.headers ?? $response?.headers ?? {}
    );
    return value && /^\d+$/.test(value) ? Number(value) * 1000 : undefined;
  }

  private static read(error: unknown): CallError {
    return (error ?? {}) as CallError;
  }

  private static statusOf(error: unknown): number | undefined {
    const { status, statusCode, $metadata } = TransientFailure.read(error);
    return status ?? statusCode ?? $metadata?.httpStatusCode;
  }

  private static retryAfterOf(headers: ResponseHeaders): string | null | undefined {
    return headers instanceof Headers ? headers.get('retry-after') : headers['retry-after'];
  }
}

export { TransientFailure };
