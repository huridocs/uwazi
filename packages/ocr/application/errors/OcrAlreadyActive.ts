import { ApplicationError } from '#errors';

/** The file already has an OCR record: one in progress, or one that already produced a result. */
class OcrAlreadyActive extends ApplicationError<{ filename: string }> {
  constructor(filename: string) {
    super({
      code: 'ocr.already_active',
      template: 'The file "{filename}" already has an OCR task',
      params: { filename },
    });
  }
}

export { OcrAlreadyActive };
