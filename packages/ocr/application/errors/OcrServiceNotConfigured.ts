import { ApplicationError } from '#errors';

class OcrServiceNotConfigured extends ApplicationError {
  constructor() {
    super({
      code: 'ocr.service_not_configured',
      template: 'The OCR feature has no service url configured',
    });
  }
}

export { OcrServiceNotConfigured };
