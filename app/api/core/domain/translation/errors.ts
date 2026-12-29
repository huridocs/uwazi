/* eslint-disable max-classes-per-file */

import { ApplicationError } from '#errors';

export class LanguageDoesNotExist extends Error {}
export class TranslationMissingLanguages extends Error {}

export class LanguageNotInstalled extends ApplicationError<{ language: string }> {
  constructor(language: string) {
    super({
      code: 'translation.language_not_installed',
      template: 'Language "{language}" is not installed.',
      params: { language },
    });
  }
}

export class PredefinedTranslationKeyNotFound extends ApplicationError<{
  language: string;
  key: string;
}> {
  constructor(language: string, key: string) {
    super({
      code: 'translation.predefined_key_not_found',
      template: 'Predefined translation key "{key}" is not available for locale "{language}".',
      params: { language, key },
    });
  }
}
