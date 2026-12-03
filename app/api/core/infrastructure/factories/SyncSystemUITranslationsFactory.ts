import {
  SyncSystemUITranslations,
  SyncSystemUITranslationsDeps,
} from '#api/core/application/SyncSystemUITranslations.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { FilesystemPredefinedTranslations } from '../translation/FilesystemPredefinedTranslations.js';
import { SettingsDataSourceFactory } from './SettingsDataSourceFactory.js';
import { TranslationsDataSourceFactory } from './TranslationsDataSourceFactory.js';

export class SyncSystemUITranslationsFactory {
  static default(overrides: Partial<SyncSystemUITranslationsDeps> = {}): SyncSystemUITranslations {
    const { transactionManager } = ExecutionContext;

    return new SyncSystemUITranslations({
      transactionManager: overrides.transactionManager ?? transactionManager,
      translationsDS: overrides.translationsDS ?? TranslationsDataSourceFactory.default(),
      settingsDS: overrides.settingsDS ?? SettingsDataSourceFactory.default(),
      predefinedTranslations: overrides.predefinedTranslations ?? FilesystemPredefinedTranslations,
    });
  }
}
