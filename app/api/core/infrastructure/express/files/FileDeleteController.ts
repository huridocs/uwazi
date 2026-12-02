import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { Dispatcher } from '#api/core/application/contracts/Dispatcher.js';
import { FileDelete } from '#api/core/application/FileDelete.js';
import { SyncDispatcherForTests } from '#api/core/libs/queue/infrastructure/SyncDispatcherForTests.js';
import { DeleteFileUseCaseFactory } from '../../factories/DeleteFileUseCaseFactory.js';
import { FilesServiceFactory } from '../../factories/FilesServiceFactory.js';
import { LoggerFactory } from '../../factories/LoggerFactory.js';
import { FileStorageFactory } from '../../files/FileStorageFactory.js';
import { DeleteFileFromStorageJobHandler } from '../../jobs/DeleteFileFromStorageJobHandler.js';
import { DispatcherFactory } from '#api/core/infrastructure/factories/DispatcherFactory.js';
import { FileNotFound } from '#api/core/domain/files/errors.js';
import { MapErrors } from '../decorators/MapErrors.js';
import { EntityNotFoundError } from '#api/core/domain/entity/errors.js';

class FileDeleteController extends AbstractController {
  @MapErrors([
    [FileNotFound, 404],
    [EntityNotFoundError, 404],
  ])
  protected async handle(): Promise<void> {
    const logger = LoggerFactory.default();
    try {
      const startTime = Date.now();

      const output = await this.useCase().execute(
        FileDelete.InputSchema.parse({ fileId: this.request.query._id })
      );

      logger.info('File delete executed successfully', {
        namespace: 'File_Delete',
        success: true,
        durationMs: Date.now() - startTime,
      });

      this.response.json([output]);
    } catch (error: unknown) {
      logger.info(
        `File delete execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        {
          namespace: 'File_Delete',
          success: false,

          dto: JSON.stringify(this.request?.query || {}),
          error: JSON.stringify(error),
        }
      );

      throw error;
    }
  }

  private useCase() {
    let jobsDispatcher: Dispatcher = DispatcherFactory.default();
    if (process.env.NODE_ENV === 'test') {
      jobsDispatcher = DispatcherFactory.default(
        new SyncDispatcherForTests({
          DeleteFileFromStorageJobHandler: async () =>
            new DeleteFileFromStorageJobHandler({ fileStorage: FileStorageFactory.default() }),
        })
      );
    }

    return DeleteFileUseCaseFactory.default({
      filesService: FilesServiceFactory.default({ jobsDispatcher }),
    });
  }
}

export { FileDeleteController };
