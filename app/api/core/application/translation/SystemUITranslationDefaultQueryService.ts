import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { LanguageNotInstalled } from '#api/core/domain/translation/errors.js';
import { SystemUITranslationsService } from './SystemUITranslationsService.js';

type Input = { locale: LanguageISO6391; key: string };

type Output = { locale: LanguageISO6391; key: string; value: string };

type Deps = { systemUITranslations: SystemUITranslationsService };

/**
 * Returns the shipped System UI CSV value for one key and locale.
 * Read-only: never writes translations.
 */
class SystemUITranslationDefaultQueryService {
  constructor(private deps: Deps) {}

  async execute({ locale, key }: Input): Promise<Output> {
    const defaults = await this.deps.systemUITranslations.getDefaultsForKey(locale, key);
    if (!defaults.has(locale)) {
      throw new LanguageNotInstalled(locale);
    }

    return { locale, key, value: defaults.get(locale)![key] };
  }
}

export { SystemUITranslationDefaultQueryService };
export type {
  Input as SystemUITranslationDefaultInput,
  Output as SystemUITranslationDefaultOutput,
  Deps as SystemUITranslationDefaultQueryServiceDeps,
};
