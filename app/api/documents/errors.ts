/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class DocumentNotFound extends ApplicationError {
  constructor() {
    super({ code: 'document.not_found', template: 'document does not exists' });
  }
}

class DocumentPageNotFound extends ApplicationError {
  constructor() {
    super({ code: 'document.page_not_found', template: 'page does not exists' });
  }
}

export { DocumentNotFound, DocumentPageNotFound };
