import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { Translation, TranslationContext } from '../domain/translation/Translation.js';
import { SettingsDataSource } from './contracts/SettingsDataSource.js';
import { TranslationsDataSource } from './contracts/TranslationsDataSource.js';
import { TransactionManager } from './contracts/TransactionManager.js';
import { PredefinedUITranslations } from './contracts/PredefinedUITranslations.js';

const SYSTEM_UI_TRANSLATION_CONTEXT: TranslationContext = {
  id: 'System',
  type: 'Uwazi UI',
  label: 'User Interface',
};

const DEFAULT_SYSTEM_UI_LANGUAGE: LanguageISO6391 = 'en';

type Deps = {
  transactionManager: TransactionManager;
  translationsDS: TranslationsDataSource;
  settingsDS: SettingsDataSource;
  predefinedTranslations: PredefinedUITranslations;
};

const partitionSystemUITranslations = (
  csvValues: Record<string, string>,
  existing: Translation[],
  language: LanguageISO6391
): { toInsert: Translation[]; toUpdate: Translation[] } => {
  const toInsert: Translation[] = [];
  const toUpdate: Translation[] = [];

  Object.entries(csvValues).forEach(([key, value]) => {
    if (!value) {
      return;
    }
    const current = existing.find(translation => translation.key === key);
    if (!current) {
      toInsert.push(new Translation(key, value, language, SYSTEM_UI_TRANSLATION_CONTEXT));
    } else if (current.value === current.key && current.value !== value) {
      toUpdate.push(new Translation(key, value, language, SYSTEM_UI_TRANSLATION_CONTEXT));
    }
  });

  return { toInsert, toUpdate };
};

/**
 * Brings the System UI translations in the database up to date with the CSV
 * files shipped in the codebase. It inserts missing keys, updates a row only
 * while its value is still the key (an untranslated placeholder) and never
 * deletes keys, so custom translations are left untouched.
 */
class SyncSystemUITranslations {
  constructor(private deps: Deps) {}

  async execute(): Promise<void> {
    const languages = await this.deps.settingsDS.getLanguageKeys();
    const available = await this.deps.predefinedTranslations.getAvailableLanguages();
    const availableSet = new Set(available);

    await languages.reduce(async (previous, language) => {
      await previous;
      await this.syncLanguage(language, availableSet);
    }, Promise.resolve());
  }

  private async syncLanguage(
    language: LanguageISO6391,
    availableSet: Set<LanguageISO6391>
  ): Promise<void> {
    const sourceLanguage = availableSet.has(language) ? language : DEFAULT_SYSTEM_UI_LANGUAGE;
    const csvValues = await this.deps.predefinedTranslations.getValues(sourceLanguage);

    await this.deps.transactionManager.run(async () => {
      const existing = await this.deps.translationsDS.getByLanguageAndContext(
        language,
        SYSTEM_UI_TRANSLATION_CONTEXT.id
      );

      const { toInsert, toUpdate } = partitionSystemUITranslations(csvValues, existing, language);

      if (toInsert.length) {
        await this.deps.translationsDS.insert(toInsert);
      }
      if (toUpdate.length) {
        await this.deps.translationsDS.upsert(toUpdate);
      }
    });
  }
}

export { SyncSystemUITranslations, SYSTEM_UI_TRANSLATION_CONTEXT };
export type { Deps as SyncSystemUITranslationsDeps };
