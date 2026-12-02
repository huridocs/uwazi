import { ApplicationError } from '#errors';

/** Job only. @untranslated */
class InvalidDocumentLayout extends ApplicationError<{ reason: string }> {
  constructor(reason: string) {
    super({
      code: 'segmentation.invalid_layout',
      template: 'Invalid document layout: {reason}',
      params: { reason },
    });
  }
}

export { InvalidDocumentLayout };
