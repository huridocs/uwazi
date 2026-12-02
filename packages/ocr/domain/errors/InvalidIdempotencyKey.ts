import { ApplicationError } from '#errors';

class InvalidIdempotencyKey extends ApplicationError<{ raw: string }> {
  constructor(raw: string) {
    super({
      code: 'ocr.invalid_idempotency_key',
      template: '"{raw}" is not a valid ocr idempotency key',
      params: { raw },
    });
  }
}

export { InvalidIdempotencyKey };
