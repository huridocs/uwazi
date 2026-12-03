import { ApplicationError } from '#errors';
import { SegmentationStatus } from '../SegmentationStatus.js';

/** Job only. @untranslated */
class InvalidSegmentationTransition extends ApplicationError<{
  segmentationId: string;
  action: string;
  from: string;
}> {
  constructor(segmentationId: string, from: SegmentationStatus, action: string) {
    super({
      code: 'segmentation.invalid_transition',
      template: 'Segmentation "{segmentationId}" cannot {action} while {from}',
      params: { segmentationId, action, from },
    });
  }
}

export { InvalidSegmentationTransition };
