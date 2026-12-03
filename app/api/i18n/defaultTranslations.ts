/* eslint-disable max-classes-per-file */
// eslint-disable-next-line no-restricted-imports
import { readFile, readdir } from 'fs/promises';

import { ApplicationError } from '#errors';
import { CSVLoader } from '#api/csv/index.js';
import { objectIndex } from '#shared/data_utils/objectIndex.js';
import { availableLanguages } from '#shared/language/index.js';

const availableLanguagesByKey = objectIndex(
  availableLanguages,
  l => l.key,
  l => l
);

export class UITranslationNotAvailable extends ApplicationError<{ locale: string }> {
  constructor(locale: string) {
    super({
      code: 'translation.predefined_not_available',
      template: 'Predefined translation for locale {locale} is not available',
      params: { locale },
    });
  }
}

export class DefaultTranslations {
  static CONTENTS_DIRECTORY = 'contents/ui-translations';

  static async retrievePredefinedTranslations(locale: string) {
    try {
      const filePath = `${DefaultTranslations.CONTENTS_DIRECTORY}/${locale}.csv`;
      const loader = new CSVLoader();
      await loader.validateFormat(filePath, {
        column_number: 2,
        no_empty_values: true,
        required_headers: ['Key', availableLanguagesByKey[locale]?.label],
      });
      const content = (await readFile(filePath)).toString();
      return content;
    } catch (e) {
      if (e.code === 'ENOENT') {
        throw new UITranslationNotAvailable(locale);
      }
      throw e;
    }
  }

  static async retrieveAvailablePredefinedLanguages() {
    try {
      const files = await readdir(DefaultTranslations.CONTENTS_DIRECTORY);
      return files.map(f => f.replace('.csv', ''));
    } catch (e) {
      if (e.code === 'ENOENT') {
        throw new Error('UI translations directory not found', { cause: e });
      }
      throw e;
    }
  }
}
