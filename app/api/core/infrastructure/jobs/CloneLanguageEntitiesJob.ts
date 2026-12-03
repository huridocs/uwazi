/* eslint-disable no-await-in-loop */
/* eslint-disable max-statements */
import { JobFailure } from '#api/core/libs/queue/infrastructure/JobFailure.js';
import { ArrayUtils } from '#api/common.v2/utils/Array.js';
import { LanguageUtils } from '#shared/language/index.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { search } from '#api/search/index.js';
import {
  HeartbeatCallback,
  JobInfo,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { WebSockets } from '#api/core/application/contracts/WebSockets.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { EntitiesDAO } from '#api/core/application/contracts/EntitiesDAO.js';
import { EntityPreviewBatchHandler } from './EntityPreviewBatchHandler.js';
import { MongoFilesDAO } from '../mongodb/files/MongoFilesDAO.js';
import { UwaziJobHandler, UwaziJobParams } from '#api/core/infrastructure/jobs/UwaziJobHandler.js';
import { PrivilegedJob } from '#api/core/infrastructure/jobs/PrivilegedJob.js';
import { QueueOptions } from '#api/core/libs/queue/application/QueueOptions.js';

type Pair = {
  from: LanguageISO6391;
  to: LanguageISO6391;
};

type Params = UwaziJobParams & {
  pairs: Pair[];
};

type JobDependencies = {
  entityDAO: EntitiesDAO;
  filesDAO: MongoFilesDAO;
  jobsDispatcher: JobsDispatcher;
  webSockets: WebSockets;
  settingsDS: SettingsDataSource;
};

@QueueOptions({ lockWindow: 1000 * 60 * 60 })
@PrivilegedJob()
class CloneLanguageEntitiesJob extends UwaziJobHandler<Params> {
  constructor(private deps: JobDependencies) {
    super();
  }

  protected async handle(
    heartbeat: HeartbeatCallback,
    params: Params,
    jobInfo?: JobInfo
  ): Promise<void> {
    try {
      for (const { from, to } of params.pairs) {
        await this.deps.entityDAO.cloneForLanguage(from, to);
        await heartbeat();
        await search.indexEntities({ language: to });

        const ISO639_3 = LanguageUtils.fromISO639_1(to)?.ISO639_3;
        if (ISO639_3) {
          const sharedIds = await this.deps.filesDAO.getDistinctEntitySharedIds({
            type: 'document',
            status: 'ready',
            language: ISO639_3,
          });

          if (sharedIds.length > 0) {
            const chunks = ArrayUtils.splitInChunks(sharedIds, 100);

            await this.deps.jobsDispatcher.dispatchMany(dispatch => {
              chunks.forEach(chunk =>
                dispatch(EntityPreviewBatchHandler, { languageKey: to, sharedIds: chunk })
              );
            });
          }
        }
        const settings = await this.deps.settingsDS.get();
        settings.setLanguageInstalling(to, false);
        await this.deps.settingsDS.update(settings);
      }
    } catch (e) {
      if (JobFailure.isFinal(e, jobInfo)) {
        for (const { to } of params.pairs) {
          const settings = await this.deps.settingsDS.get();
          settings.setLanguageInstalling(to, false);
          await this.deps.settingsDS.update(settings);
        }
      }
      throw e;
    }

    if (jobInfo) {
      this.deps.webSockets.emitToTenant(jobInfo.namespace, 'translationsInstallDone');
    }
  }
}

export { CloneLanguageEntitiesJob };
