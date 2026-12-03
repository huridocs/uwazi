import { ApplicationError } from '#errors';

class OcrNotEnabled extends ApplicationError {
  constructor() {
    super({ code: 'ocr.not_enabled', template: 'OCR is not enabled' });
  }
}

export { OcrNotEnabled };
