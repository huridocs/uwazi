import { Readable } from 'stream';
import csv from '#api/csv/index.js';
import { PredefinedUITranslations } from '#api/core/application/translation/PredefinedUITranslations.js';
import { DefaultTranslations } from '#api/i18n/defaultTranslations.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';

const getAvailableLanguages = async (): Promise<LanguageISO6391[]> => {
  const languages = await DefaultTranslations.retrieveAvailablePredefinedLanguages();
  return languages as LanguageISO6391[];
};

const getValues = async (language: LanguageISO6391): Promise<Record<string, string>> => {
  const content = await DefaultTranslations.retrievePredefinedTranslations(language);
  const values: Record<string, string> = {};

  await csv(Readable.from(content))
    .onRow(async row => {
      const valueColumn = Object.keys(row).find(header => header !== 'Key');
      const value = valueColumn ? row[valueColumn] : undefined;
      if (row.Key && value) {
        values[row.Key] = value;
      }
    })
    .read();

  return values;
};

/**
 * Reads the predefined System UI translations shipped in `contents/ui-translations/*.csv`.
 */
export const FilesystemPredefinedTranslations: PredefinedUITranslations = {
  getAvailableLanguages,
  getValues,
};
