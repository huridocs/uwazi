import { ApplicationError } from '#errors';

/**
 * The segmentation service could not be reached, or failed on its side. Worth retrying.
 *
 * Job only. @untranslated
 */
class SegmentationServiceUnavailable extends ApplicationError {
  constructor(cause?: Error) {
    super({
      code: 'segmentation.service_unavailable',
      template: 'The segmentation service is unavailable',
      cause,
    });
  }
}

export { SegmentationServiceUnavailable };
