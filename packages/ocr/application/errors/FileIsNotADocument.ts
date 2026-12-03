import { ApplicationError } from '#errors';

class FileIsNotADocument extends ApplicationError<{ filename: string }> {
  constructor(filename: string) {
    super({
      code: 'ocr.file_is_not_a_document',
      template: 'The file "{filename}" is not a document',
      params: { filename },
    });
  }
}

export { FileIsNotADocument };
