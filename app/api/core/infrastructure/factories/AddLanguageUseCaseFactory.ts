import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { TranslationsDataSourceFactory } from '#api/core/infrastructure/factories/TranslationsDataSourceFactory.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { AddLanguageUseCase } from '#api/core/application/AddLanguage.js';
import { SystemUITranslationsServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationsServiceFactory.js';
import { SyncDispatcherForTests } from '#api/core/libs/queue/infrastructure/SyncDispatcherForTests.js';
import { CloneLanguageEntitiesJob } from '../jobs/CloneLanguageEntitiesJob.js';
import { CloneLanguageEntitiesJobFactory } from './CloneLanguageEntitiesJobFactory.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { DispatcherFactory } from '#api/core/infrastructure/factories/DispatcherFactory.js';

const createAddLanguageJobsDispatcher = (): JobsDispatcher => {
  if (process.env.NODE_ENV !== 'test') {
    return ExecutionContext.jobsDispatcher;
  }

  const innerDispatcher = new SyncDispatcherForTests({});
  const cloneJob = CloneLanguageEntitiesJobFactory.default({ jobsDispatcher: innerDispatcher });
  return new SyncDispatcherForTests({
    [CloneLanguageEntitiesJob.name]: async () => cloneJob,
  });
};

class AddLanguageUseCaseFactory {
  static default(
    overrides?: Partial<ConstructorParameters<typeof AddLanguageUseCase>[0]>
  ): AddLanguageUseCase {
    const { actor, tenant, eventEmitter, transactionManager } = ExecutionContext;

    return new AddLanguageUseCase(
      {
        transactionManager,
        settingsDS: SettingsDataSourceFactory.default(),
        translationsDS: TranslationsDataSourceFactory.default({ transactionManager }),
        systemUITranslations: SystemUITranslationsServiceFactory.default({ transactionManager }),
        eventEmitter,
        dispatcher: DispatcherFactory.default(createAddLanguageJobsDispatcher()),
        ...overrides,
      },
      { actor, tenant }
    );
  }
}

export { AddLanguageUseCaseFactory };
