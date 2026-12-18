import {
  SystemUITranslationDefaultQueryService,
  SystemUITranslationDefaultQueryServiceDeps,
} from '#api/core/application/translation/SystemUITranslationDefaultQueryService.js';
import { SystemUITranslationsServiceFactory } from './SystemUITranslationsServiceFactory.js';

export class SystemUITranslationDefaultQueryServiceFactory {
  static default(
    overrides: Partial<SystemUITranslationDefaultQueryServiceDeps> = {}
  ): SystemUITranslationDefaultQueryService {
    return new SystemUITranslationDefaultQueryService({
      systemUITranslations:
        overrides.systemUITranslations ?? SystemUITranslationsServiceFactory.default(),
      ...overrides,
    });
  }
}
