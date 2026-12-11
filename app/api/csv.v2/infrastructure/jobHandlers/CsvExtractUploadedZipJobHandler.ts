import { UwaziJobHandler, UwaziJobParams } from '#api/core/infrastructure/jobs/UwaziJobHandler.js';
import {
  HeartbeatCallback,
  JobInfo,
  Params as DispatchableParams,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { V1WebSocketsWrapper } from '#api/core/infrastructure/services/V1WebSocketsWrapper.js';
import {
  CsvExtractUploadedZipJob,
  ExtractionProgress,
} from '../../application/jobs/CsvExtractUploadedZipJob.js';
import {
  dispatchCleanupAfterCancelledStage,
  handleTerminalFailureCleanup,
} from './CsvCleanupDispatch.js';

type Params = UwaziJobParams & {
  importId: string;
};

type Deps = {
  useCase: CsvExtractUploadedZipJob;
  sockets: V1WebSocketsWrapper;
};

export class CsvExtractUploadedZipJobHandler extends UwaziJobHandler<Params> {
  constructor(private deps: Deps) {
    super();
  }

  private static parseParams(params: DispatchableParams): Params {
    const { importId, userId } = params;
    if (typeof importId !== 'string') {
      throw new Error('CsvExtractUploadedZipJobHandler requires params.importId:string');
    }
    if (typeof userId !== 'string') {
      throw new Error('CsvExtractUploadedZipJobHandler requires params.userId:string');
    }
    return { importId, userId };
  }

  async handleDispatch(
    heartbeat: HeartbeatCallback,
    params: DispatchableParams,
    jobInfo?: JobInfo
  ): Promise<void> {
    return super.handleDispatch(
      heartbeat,
      CsvExtractUploadedZipJobHandler.parseParams(params),
      jobInfo
    );
  }

  async handle(heartbeat: HeartbeatCallback, params: Params, jobInfo?: JobInfo): Promise<void> {
    if (!jobInfo) {
      throw new Error('CsvExtractUploadedZipJobHandler requires a job namespace');
    }
    const tenantName = jobInfo.namespace;

    try {
      await this.deps.useCase.execute({
        importId: params.importId,
        userId: params.userId,
        callbacks: {
          onStart: ({ importId }: { importId: string }) => {
            this.deps.sockets.emitToTenantAdminsAndEditors(tenantName, 'csvImport:extract:start', {
              importId,
            });
          },
          onProgress: (info: ExtractionProgress) => {
            // Renew lock while making progress
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            heartbeat();
            if (info.type === 'files') {
              this.deps.sockets.emitToTenantAdminsAndEditors(
                tenantName,
                'csvImport:extract:progress',
                {
                  importId: info.importId,
                  stage: 'files',
                  processedFiles: info.processedFiles,
                }
              );
              return;
            }
            this.deps.sockets.emitToTenantAdminsAndEditors(
              tenantName,
              'csvImport:extract:progress',
              {
                importId: info.importId,
                stage: 'rows',
                stagedRows: info.stagedRows,
              }
            );
          },
          onSuccess: ({ importId }: { importId: string }) => {
            this.deps.sockets.emitToTenantAdminsAndEditors(
              tenantName,
              'csvImport:extract:success',
              {
                importId,
              }
            );
          },
          onError: ({ importId, error }: { importId: string; error: Error }) => {
            this.deps.sockets.emitToTenantAdminsAndEditors(tenantName, 'csvImport:extract:error', {
              importId,
              message: error.message,
            });
          },
        },
      });
      await dispatchCleanupAfterCancelledStage({
        useCase: this.deps.useCase,
        importId: params.importId,
        userId: params.userId,
      });
    } catch (e) {
      await handleTerminalFailureCleanup({
        useCase: this.deps.useCase,
        importId: params.importId,
        userId: params.userId,
        error: e,
        jobInfo,
      });
      throw e;
    }
  }
}
