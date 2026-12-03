import { TransientFailure } from '#errors';
import { SegmentationResultGone } from '../../application/errors/SegmentationResultGone.js';
import { SegmentationServiceUnavailable } from '../../application/errors/SegmentationServiceUnavailable.js';

type CallError = { status?: number };

/**
 * How the service fails, in the module's terms. It answers 404 when a layout was already handed
 * out and 422 when the xml is gone; a 5xx, a 429 or no answer at all means it is down, which is worth
 * retrying. Anything else is not a failure of the service and is left as it is.
 */
class ServiceFailure {
  static ofUpload(error: unknown): unknown {
    return TransientFailure.is(error)
      ? new SegmentationServiceUnavailable(error as Error, TransientFailure.retryAfterMs(error))
      : error;
  }

  static ofResultFetch(error: unknown): unknown {
    const { status } = error as CallError;
    if (status === 404 || status === 422) {
      return new SegmentationResultGone(error as Error);
    }
    return ServiceFailure.ofUpload(error);
  }

  static ofResponse(status: number): Error {
    return Object.assign(new Error(`The segmentation service answered ${status}`), { status });
  }
}

export { ServiceFailure };
