/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';
import type { Params } from '#errors';
import { PDFDocument } from './PDFDocument.js';

/** Job only. @untranslated */
export class ProcessingFileNotFound extends ApplicationError<{ fileId: string }> {
  constructor(fileId: string) {
    super({
      code: 'file.processing_file_not_found',
      template: 'The File with Id "{fileId}" was not found.',
      params: { fileId },
    });
  }
}

/** Job only. @untranslated */
export class ProcessingFileFailed extends ApplicationError<{ fileId: string }> {
  readonly file: PDFDocument;

  constructor(file: PDFDocument, cause: Error) {
    super({
      code: 'file.post_process_failed',
      template: 'Failed PostProcess for file with Id "{fileId}"',
      params: { fileId: file.id },
      cause,
    });
    this.file = file;
  }
}

export class FileNotFound extends ApplicationError<Params> {
  constructor({ template, params = {} }: { template: string; params?: Params }) {
    super({ code: 'file.not_found', template, params });
  }

  static withId(id: string) {
    return new FileNotFound({ template: 'file with id: {id} not found', params: { id } });
  }

  static named(filename: string) {
    return new FileNotFound({ template: 'file: {filename} not found', params: { filename } });
  }

  static withoutToc() {
    return new FileNotFound({ template: 'no document without toc found' });
  }

  /** Says nothing about the file: it is missing, or the user may not know it exists. */
  static undisclosed() {
    return new FileNotFound({ template: 'file not found' });
  }

  static inStorage(filename: string) {
    return new FileNotFound({
      template: 'The content of the file "{filename}" is not in storage',
      params: { filename },
    });
  }
}

/** Job only. @untranslated */
export class CannotTransformFileToAttachment extends ApplicationError<{
  id: string;
  type: string;
}> {
  constructor(id: string, type: string, cause?: Error) {
    super({
      code: 'file.cannot_transform_to_attachment',
      template: "Cannot transform File {id}: type is '{type}', expected 'document'",
      params: { id, type },
      cause,
    });
  }
}
