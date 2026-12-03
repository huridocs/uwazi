import { ExternalServiceError } from './ExternalServiceError.js';
import { TransientFailure } from './TransientFailure.js';

/**
 * A call an outbound adapter makes to another service. A failure that may pass becomes an
 * `ExternalServiceError`; any other is left as it is.
 */
class ExternalCall {
  static async to<T>(service: string, call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof ExternalServiceError || !TransientFailure.is(error)) throw error;
      throw new ExternalServiceError(service, {
        cause: error,
        retryAfterMs: TransientFailure.retryAfterMs(error),
      });
    }
  }
}

export { ExternalCall };
