import { ResetSystemUITranslationsUseCase } from '#api/core/application/ResetSystemUITranslations.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { SystemUITranslationsServiceFactory } from './SystemUITranslationsServiceFactory.js';

export class ResetSystemUITranslationsUseCaseFactory {
  static default(
    overrides: Partial<ConstructorParameters<typeof ResetSystemUITranslationsUseCase>[0]> = {}
  ): ResetSystemUITranslationsUseCase {
    const { actor, tenant, transactionManager } = ExecutionContext;

    return new ResetSystemUITranslationsUseCase(
      {
        transactionManager,
        systemUITranslations: SystemUITranslationsServiceFactory.default({ transactionManager }),
        ...overrides,
      },
      { actor, tenant }
    );
  }
}
