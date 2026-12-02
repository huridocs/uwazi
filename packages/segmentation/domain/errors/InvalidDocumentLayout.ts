import { ApplicationError } from '#errors';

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
