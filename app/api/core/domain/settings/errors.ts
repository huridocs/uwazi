/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

export class LanguageNotFoundError extends ApplicationError<{ key: string }> {
  constructor(key: string) {
    super({
      code: 'settings.language_not_found',
      template: 'Language not found: {key}',
      params: { key },
    });
  }
}

export class CannotDeleteDefaultLanguageError extends ApplicationError {
  constructor() {
    super({
      code: 'settings.cannot_delete_default_language',
      template: 'Cannot delete the default language.',
    });
  }
}

export class DefaultLanguageMissingError extends ApplicationError {
  constructor() {
    super({
      code: 'settings.default_language_missing',
      template: 'Default language needs to be defined.',
    });
  }
}
