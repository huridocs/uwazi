import { ApplicationError } from '#errors';

/**
 * The service no longer holds the result: it hands each one out once, so a result already fetched,
 * or lost on its side, is gone. Requesting the segmentation again is the way forward.
 *
 * Job only. @untranslated
 */
class SegmentationResultGone extends ApplicationError {
  constructor(cause?: Error) {
    super({
      code: 'segmentation.result_gone',
      template: 'The segmentation result is no longer available',
      cause,
    });
  }
}

export { SegmentationResultGone };
