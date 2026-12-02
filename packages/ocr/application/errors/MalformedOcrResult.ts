import { ApplicationError } from '#errors';

/**
 * The OCR service sent something that cannot be understood. Retrying will not help.
 *
 * Job only. @untranslated
 */
class MalformedOcrResult extends ApplicationError<{ reason: string }> {
  constructor(reason: string, cause?: Error) {
    super({
      code: 'ocr.malformed_result',
      template: 'Malformed OCR result: {reason}',
      params: { reason },
      cause,
    });
  }
}

export { MalformedOcrResult };
