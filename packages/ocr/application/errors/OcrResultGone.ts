import { ApplicationError } from '#errors';

/**
 * The service no longer holds the result: it hands each one out once, so a result already fetched,
 * or lost on its side, is gone. Requesting the OCR again is the way forward.
 *
 * Job only. @untranslated
 */
class OcrResultGone extends ApplicationError {
  constructor(cause?: Error) {
    super({ code: 'ocr.result_gone', template: 'The OCR result is no longer available', cause });
  }
}

export { OcrResultGone };
