import { ApplicationError } from '#errors';

/** Job only. @untranslated */
class InvalidIdempotencyKey extends ApplicationError<{ raw: string }> {
  constructor(raw: string) {
    super({
      code: 'segmentation.invalid_idempotency_key',
      template: '"{raw}" is not a valid segmentation idempotency key',
      params: { raw },
    });
  }
}

export { InvalidIdempotencyKey };
