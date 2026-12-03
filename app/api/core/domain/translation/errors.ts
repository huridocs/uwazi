/* eslint-disable max-classes-per-file */

import { ApplicationError } from '#errors';

export class LanguageDoesNotExist extends Error {}
export class TranslationMissingLanguages extends Error {}

export class LanguageNotInstalled extends ApplicationError<{ locale: string }> {
  constructor(locale: string) {
    super({
      code: 'translation.language_not_installed',
      template: 'Language {locale} is not installed',
      params: { locale },
    });
  }
}
