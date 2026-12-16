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

/** Native, whatever its cause: the queue retries it, and the last attempt marks the file as failed. */
export class ProcessingFileFailed extends Error {
  readonly file: PDFDocument;

  constructor(file: PDFDocument, cause: Error) {
    super(`Failed PostProcess for file with Id "${file.id}"`, { cause });
    this.name = 'ProcessingFileFailed';
    this.file = file;
  }
}

export class FileNotFound extends ApplicationError<Params> {
  constructor({
    code,
    template,
    params = {},
  }: {
    code: string;
    template: string;
    params?: Params;
  }) {
    super({ code, template, params });
  }

  static withId(id: string) {
    return new FileNotFound({
      code: 'file.not_found.with_id',
      template: 'file with id: {id} not found',
      params: { id },
    });
  }

  static named(filename: string) {
    return new FileNotFound({
      code: 'file.not_found.named',
      template: 'file: {filename} not found',
      params: { filename },
    });
  }

  static withoutToc() {
    return new FileNotFound({
      code: 'file.not_found.without_toc',
      template: 'no document without toc found',
    });
  }

  /** Says nothing about the file: it is missing, or the user may not know it exists. */
  static undisclosed() {
    return new FileNotFound({ code: 'file.not_found', template: 'file not found' });
  }

  static inStorage(filename: string) {
    return new FileNotFound({
      code: 'file.not_found.in_storage',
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
