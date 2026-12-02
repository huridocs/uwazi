import { ApplicationError } from '#errors';

/** The OCR service could not be reached, or failed on its side. Worth retrying. */
class OcrServiceUnavailable extends ApplicationError {
  constructor(cause?: Error) {
    super({ code: 'ocr.service_unavailable', template: 'The OCR service is unavailable', cause });
  }
}

export { OcrServiceUnavailable };
