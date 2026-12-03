import { ExternalServiceError } from '#errors';

/** The OCR service could not be reached, or failed on its side. Worth retrying. */
class OcrServiceUnavailable extends ExternalServiceError {
  constructor(cause?: Error, retryAfterMs?: number) {
    super('ocr', {
      code: 'ocr.service_unavailable',
      template: 'The OCR service is unavailable',
      cause,
      retryAfterMs,
    });
  }
}

export { OcrServiceUnavailable };
