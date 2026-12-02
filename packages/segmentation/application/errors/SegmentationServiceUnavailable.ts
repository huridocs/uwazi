import { ExternalServiceError } from '#errors';

/**
 * The segmentation service could not be reached, or failed on its side. Worth retrying.
 *
 * Job only. @untranslated
 */
class SegmentationServiceUnavailable extends ExternalServiceError {
  constructor(cause?: Error, retryAfterMs?: number) {
    super('segmentation', {
      code: 'segmentation.service_unavailable',
      template: 'The segmentation service is unavailable',
      cause,
      retryAfterMs,
    });
  }
}

export { SegmentationServiceUnavailable };
