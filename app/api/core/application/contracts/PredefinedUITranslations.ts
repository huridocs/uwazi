import { LanguageISO6391 } from '#shared/types/commonTypes.js';

/**
 * Read-only source for the predefined System UI translations shipped in
 * `contents/ui-translations/*.csv`. Implemented by a filesystem adapter.
 */
export interface PredefinedUITranslations {
  getAvailableLanguages(): Promise<LanguageISO6391[]>;
  getValues(language: LanguageISO6391): Promise<Record<string, string>>;
}
