import { PredefinedUITranslations } from '#api/core/application/contracts/PredefinedUITranslations.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { TransactionManager } from '#api/core/application/contracts/TransactionManager.js';
import { TranslationsDataSource } from '#api/core/application/contracts/TranslationsDataSource.js';
import { Translation } from '#api/core/domain/translation/Translation.js';
import {
  LanguageNotInstalled,
  PredefinedTranslationKeyNotFound,
} from '#api/core/domain/translation/errors.js';
import { SYSTEM_UI_TRANSLATION_CONTEXT } from '#api/core/domain/translation/systemUITranslationContext.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';

type Deps = {
  transactionManager: TransactionManager;
  translationsDS: TranslationsDataSource;
  settingsDS: SettingsDataSource;
  predefinedTranslations: PredefinedUITranslations;
};

/** The shipped System UI values, with one entry per installed language. */
type SystemUIDefaults = Map<LanguageISO6391, Record<string, string>>;

const FALLBACK_LANGUAGE: LanguageISO6391 = 'en';

const toTranslations = (language: LanguageISO6391, values: Record<string, string>) =>
  Translation.forLanguages(SYSTEM_UI_TRANSLATION_CONTEXT, values, [language]);

/**
 * Restores the System UI translations of a language to the values shipped with Uwazi.
 * Every key has to exist in all the installed languages, so the other languages get
 * the rows they are missing, but the rows they already have are left untouched.
 */
class SystemUITranslationsService {
  constructor(private deps: Deps) {}

  async hasDefaults(locale: LanguageISO6391): Promise<boolean> {
    return (await this.deps.predefinedTranslations.getAvailableLanguages()).includes(locale);
  }

  /** Reads files, so call it before opening the transaction. */
  async getDefaults(locale: LanguageISO6391): Promise<SystemUIDefaults> {
    const localeValues = await this.deps.predefinedTranslations.getValues(locale);
    const fallbackValues = await this.getValuesIfAvailable(FALLBACK_LANGUAGE);
    const languages = await this.deps.settingsDS.getLanguageKeys();

    const entries = await Promise.all(
      languages.map(async (language): Promise<[LanguageISO6391, Record<string, string>]> => {
        if (language === locale) {
          return [language, localeValues];
        }
        const ownValues = await this.getValuesIfAvailable(language);
        const values = Object.keys(localeValues).map(key => [
          key,
          ownValues[key] || fallbackValues[key] || key,
        ]);
        return [language, Object.fromEntries(values)];
      })
    );

    return new Map(entries);
  }

  /**
   * Same as getDefaults, but only for one System UI key.
   * Reads files, so call it before opening the transaction.
   */
  async getDefaultsForKey(locale: LanguageISO6391, key: string): Promise<SystemUIDefaults> {
    const defaults = await this.getDefaults(locale);
    if (!defaults.has(locale)) {
      throw new LanguageNotInstalled(locale);
    }

    const localeValues = defaults.get(locale)!;
    if (!(key in localeValues)) {
      throw new PredefinedTranslationKeyNotFound(locale, key);
    }

    return new Map([...defaults].map(([language, values]) => [language, { [key]: values[key] }]));
  }

  async applyDefaults(locale: LanguageISO6391, defaults: SystemUIDefaults): Promise<void> {
    this.ensureTransaction();

    await [...defaults].reduce(async (previous, [language, values]) => {
      await previous;
      await this.applyToLanguage(language, values, { overwrite: language === locale });
    }, Promise.resolve());
  }

  private async applyToLanguage(
    language: LanguageISO6391,
    values: Record<string, string>,
    { overwrite }: { overwrite: boolean }
  ): Promise<void> {
    const existing = await this.deps.translationsDS.getByLanguageAndContext(
      language,
      SYSTEM_UI_TRANSLATION_CONTEXT.id
    );
    const currentValues = new Map(existing.map(({ key, value }) => [key, value]));
    const translations = toTranslations(language, values);

    await this.deps.translationsDS.insert(
      translations.filter(({ key }) => !currentValues.has(key))
    );

    if (overwrite) {
      await this.deps.translationsDS.upsert(
        translations.filter(
          ({ key, value }) => currentValues.has(key) && currentValues.get(key) !== value
        )
      );
    }
  }

  private async getValuesIfAvailable(language: LanguageISO6391): Promise<Record<string, string>> {
    return (await this.hasDefaults(language))
      ? this.deps.predefinedTranslations.getValues(language)
      : {};
  }

  private ensureTransaction() {
    if (!this.deps.transactionManager.isRunning()) {
      throw new Error('This operation must be called within a transaction');
    }
  }
}

export { SystemUITranslationsService };
export type { Deps as SystemUITranslationsServiceDeps, SystemUIDefaults };
