import {
  SyncSystemUITranslations,
  SyncSystemUITranslationsDeps,
} from '#api/core/application/translation/SyncSystemUITranslations.js';
import { FilesystemPredefinedTranslations } from '../translation/FilesystemPredefinedTranslations.js';
import { SettingsDataSourceFactory } from './SettingsDataSourceFactory.js';
import { TranslationsDataSourceFactory } from './TranslationsDataSourceFactory.js';

export class SyncSystemUITranslationsFactory {
  static default(overrides: Partial<SyncSystemUITranslationsDeps> = {}): SyncSystemUITranslations {
    return new SyncSystemUITranslations({
      translationsDS: overrides.translationsDS ?? TranslationsDataSourceFactory.default(),
      settingsDS: overrides.settingsDS ?? SettingsDataSourceFactory.default(),
      predefinedTranslations: overrides.predefinedTranslations ?? FilesystemPredefinedTranslations,
    });
  }
}
