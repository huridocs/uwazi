/* eslint-disable max-classes-per-file */
import { EntityNotFoundError } from '#api/core/domain/entity/errors.js';
import { Result } from '#api/core/libs/Result.js';
import { CsvPreflightJobFactory } from '../../../infrastructure/factories/CsvPreflightJobFactory.js';
import {
  CsvImportDomain,
  CsvImportStatus,
  ThesauriValuesCreation,
} from '../../../domain/CsvImport.js';

jest.mock('api/core/infrastructure/jobs/TemplatePostProcessEntitiesJob', () => ({
  TemplatePostProcessEntitiesJob: class {},
}));
jest.mock('api/core/application/TemplatePostProcessService', () => ({
  TemplatePostProcessService: class {},
}));

const createTransactionManager = () =>
  ({
    run: jest.fn(async (fn: any) => fn()),
  }) as any;

describe('CsvPreflightJob error handling', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  // eslint-disable-next-line max-statements
  it.each([
    ['that can be retried', new Error('rows explode'), CsvImportStatus.Retrying, true],
    ['that is permanent', new EntityNotFoundError('entity'), CsvImportStatus.Failed, false],
  ])('should persist a failure %s and emit onError', async (_case, failure, status, retryable) => {
    const transactionManager = createTransactionManager();
    const csvImport = CsvImportDomain.withStorage(
      CsvImportDomain.create({
        id: 'import',
        templateId: 'template',
        file: {
          originalName: 'orig.csv',
          mimeType: 'text/csv',
          size: 10,
        },
        createdBy: 'user',
        thesauriValuesCreation: ThesauriValuesCreation.Allowed,
      }),
      'csv-imports/import/orig.csv'
    );

    const csvImportsDS = {
      getById: jest.fn().mockResolvedValue(Result.ok(csvImport)),
      update: jest.fn().mockResolvedValue(undefined),
      isCancelled: jest.fn().mockResolvedValue(false),
    };
    const rowsDS = {
      countByImport: jest.fn().mockResolvedValue(10),
      getByImport: jest.fn().mockRejectedValue(failure),
    };

    const { useCase } = CsvPreflightJobFactory.build({
      transactionManager: transactionManager as any,
      csvImportsDS: csvImportsDS as any,
      rowsDS: rowsDS as any,
      templatesDS: { getById: jest.fn() } as any,
      settingsDS: {
        getLanguageKeys: jest.fn(),
        getDefaultLanguageKey: jest.fn(),
        get: jest.fn(),
      } as any,
      thesauriDS: {
        getById: jest.fn(),
        exists: jest.fn(),
        existsById: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      } as any,
      thesauriValuesDS: {
        replacePendingValues: jest.fn(),
      } as any,
      relationshipPendingValuesDS: {
        replacePendingValues: jest.fn(),
      } as any,
      jobsDispatcher: {
        dispatch: jest.fn(),
      } as any,
    });

    const callbacks = {
      onStart: jest.fn(),
      onSuccess: jest.fn(),
      onError: jest.fn(),
      onProgress: jest.fn(),
    };

    await expect(
      useCase.execute({
        importId: 'import',
        userId: 'user',
        callbacks,
      })
    ).rejects.toBe(failure);

    expect(callbacks.onError).toHaveBeenCalledWith({
      importId: 'import',
      error: expect.any(Error),
    });

    expect(csvImportsDS.update).toHaveBeenCalledTimes(2);
    const failureUpdate = csvImportsDS.update.mock.calls[1][0];
    expect(failureUpdate.status).toBe(status);
    expect(failureUpdate.failure).toEqual(
      expect.objectContaining({
        message: failure.message,
        stage: 'preflight:scan',
        retryable,
      })
    );
  });
});
