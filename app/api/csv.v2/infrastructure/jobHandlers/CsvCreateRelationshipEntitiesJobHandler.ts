import { UwaziJobHandler, UwaziJobParams } from '#api/core/infrastructure/jobs/UwaziJobHandler.js';
import {
  HeartbeatCallback,
  JobInfo,
  Params as DispatchableParams,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { V1WebSocketsWrapper } from '#api/core/infrastructure/services/V1WebSocketsWrapper.js';
import {
  CsvCreateRelationshipEntitiesJob,
  RelationshipsProgress,
} from '../../application/jobs/CsvCreateRelationshipEntitiesJob.js';
import {
  dispatchCleanupAfterCancelledStage,
  handleTerminalFailureCleanup,
} from './CsvCleanupDispatch.js';

type Params = UwaziJobParams & {
  importId: string;
};

type Deps = {
  useCase: CsvCreateRelationshipEntitiesJob;
  sockets: V1WebSocketsWrapper;
};

export class CsvCreateRelationshipEntitiesJobHandler extends UwaziJobHandler<Params> {
  constructor(private deps: Deps) {
    super();
  }

  private static parseParams(params: DispatchableParams): Params {
    const { importId, userId } = params;
    if (typeof importId !== 'string') {
      throw new Error('CsvCreateRelationshipEntitiesJobHandler requires params.importId:string');
    }
    if (typeof userId !== 'string') {
      throw new Error('CsvCreateRelationshipEntitiesJobHandler requires params.userId:string');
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
      CsvCreateRelationshipEntitiesJobHandler.parseParams(params),
      jobInfo
    );
  }

  async handle(heartbeat: HeartbeatCallback, params: Params, jobInfo?: JobInfo): Promise<void> {
    if (!jobInfo) {
      throw new Error('CsvCreateRelationshipEntitiesJobHandler requires a job namespace');
    }
    const tenantName = jobInfo.namespace;

    try {
      await this.deps.useCase.execute({
        importId: params.importId,
        userId: params.userId,
        callbacks: {
          onStart: ({ importId }) => {
            this.deps.sockets.emitToTenantAdminsAndEditors(
              tenantName,
              'csvImport:preflight:relationships:create:start',
              { importId }
            );
          },
          onProgress: (info: RelationshipsProgress) => {
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            heartbeat();
            this.deps.sockets.emitToTenantAdminsAndEditors(
              tenantName,
              'csvImport:preflight:relationships:create:progress',
              {
                importId: info.importId,
                processedTemplates: info.processedTemplates,
                totalTemplates: info.totalTemplates,
                createdEntities: info.createdEntities,
              }
            );
          },
          onSuccess: ({ importId }) => {
            this.deps.sockets.emitToTenantAdminsAndEditors(
              tenantName,
              'csvImport:preflight:relationships:create:success',
              { importId }
            );
          },
          onError: ({ importId, error }: { importId: string; error: Error }) => {
            this.deps.sockets.emitToTenantAdminsAndEditors(
              tenantName,
              'csvImport:preflight:relationships:create:error',
              { importId, message: error.message }
            );
          },
        },
      });
      await dispatchCleanupAfterCancelledStage({
        useCase: this.deps.useCase,
        importId: params.importId,
        userId: params.userId,
      });
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      heartbeat();
    } catch (error) {
      await handleTerminalFailureCleanup({
        useCase: this.deps.useCase,
        importId: params.importId,
        userId: params.userId,
        error,
        jobInfo,
      });
      throw error;
    }
  }
}
