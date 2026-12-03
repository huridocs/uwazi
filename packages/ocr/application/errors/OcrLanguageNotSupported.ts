import { ApplicationError } from '#errors';

class OcrLanguageNotSupported extends ApplicationError<{ language: string }> {
  constructor(language: string | undefined) {
    super({
      code: 'ocr.language_not_supported',
      template: 'The OCR service does not support the language "{language}"',
      params: { language: language ?? 'none' },
    });
  }
}

export { OcrLanguageNotSupported };
