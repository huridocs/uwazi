import { TransientFailure } from '#errors';
import { OcrResultGone } from '../../application/errors/OcrResultGone.js';
import { OcrServiceUnavailable } from '../../application/errors/OcrServiceUnavailable.js';

type CallError = { status?: number };

/**
 * How the service fails, in the module's terms. It answers 404 when a result was already handed
 * out; a 5xx, a 429 or no answer at all means it is down, which is worth retrying. Anything else is not a
 * failure of the service and is left as it is.
 */
class ServiceFailure {
  static ofCall(error: unknown): unknown {
    return TransientFailure.is(error)
      ? new OcrServiceUnavailable(error as Error, TransientFailure.retryAfterMs(error))
      : error;
  }

  static ofResultFetch(error: unknown): unknown {
    const { status } = (error ?? {}) as CallError;
    return status === 404 ? new OcrResultGone(error as Error) : ServiceFailure.ofCall(error);
  }

  static ofResponse(status: number): Error {
    return Object.assign(new Error(`The OCR service answered ${status}`), { status });
  }
}

export { ServiceFailure };
