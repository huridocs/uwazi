import {
  SystemUITranslationsService,
  SystemUITranslationsServiceDeps,
} from '#api/core/application/translation/SystemUITranslationsService.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { FilesystemPredefinedTranslations } from '../translation/FilesystemPredefinedTranslations.js';
import { SettingsDataSourceFactory } from './SettingsDataSourceFactory.js';
import { TranslationsDataSourceFactory } from './TranslationsDataSourceFactory.js';

export class SystemUITranslationsServiceFactory {
  static default(
    overrides: Partial<SystemUITranslationsServiceDeps> = {}
  ): SystemUITranslationsService {
    const transactionManager = overrides.transactionManager ?? ExecutionContext.transactionManager;

    return new SystemUITranslationsService({
      transactionManager,
      translationsDS:
        overrides.translationsDS ?? TranslationsDataSourceFactory.default({ transactionManager }),
      settingsDS: overrides.settingsDS ?? SettingsDataSourceFactory.default(),
      predefinedTranslations: overrides.predefinedTranslations ?? FilesystemPredefinedTranslations,
    });
  }
}
