import { ApplicationError } from '#errors';

/** The segmentation service sent something that cannot be understood. Retrying will not help. */
class MalformedSegmentationResult extends ApplicationError<{ reason: string }> {
  constructor(reason: string, cause?: Error) {
    super({
      code: 'segmentation.malformed_result',
      template: 'Malformed segmentation result: {reason}',
      params: { reason },
      cause,
    });
  }
}

export { MalformedSegmentationResult };
