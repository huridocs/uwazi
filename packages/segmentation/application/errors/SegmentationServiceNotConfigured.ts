import { ApplicationError } from '#errors';

/** Job only. @untranslated */
class SegmentationServiceNotConfigured extends ApplicationError {
  constructor() {
    super({
      code: 'segmentation.service_not_configured',
      template: 'The segmentation feature has no service url configured',
    });
  }
}

export { SegmentationServiceNotConfigured };
