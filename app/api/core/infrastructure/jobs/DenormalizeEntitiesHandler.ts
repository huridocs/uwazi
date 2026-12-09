import {
  HeartbeatCallback,
  JobInfo,
} from '#api/core/libs/queue/application/contracts/Dispatchable.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { EntitiesDataSource } from '#api/core/application/contracts/EntitiesDataSource.js';
import { TemplatesDataSource } from '#api/core/application/contracts/TemplatesDataSource.js';
import { EntityChanges } from '#api/core/domain/entity/EntityChanges.js';
import { ArrayUtils } from '#api/common.v2/utils/Array.js';
import { DenormalizeEntitiesChunkHandler } from './DenormalizeEntitiesChunkHandler.js';
import { UwaziJobHandler } from '#api/core/infrastructure/jobs/UwaziJobHandler.js';
import { PrivilegedJob } from '#api/core/infrastructure/jobs/PrivilegedJob.js';
import {
  DenormalizeThesaurusEntitiesParams,
  DenormalizeRelationshipsParams,
} from './DenormalizeEntitiesJobParams.js';

type Params = DenormalizeThesaurusEntitiesParams | DenormalizeRelationshipsParams;

type JobDependencies = {
  entitiesDS: EntitiesDataSource;
  templatesDS: TemplatesDataSource;
  jobsDispatcher: JobsDispatcher;
};

function collectNew(ids: string[], seen: Set<string>): string[] {
  const fresh = ids.filter(id => !seen.has(id));
  fresh.forEach(id => seen.add(id));
  return fresh;
}

async function computeReferencingClosure(
  sharedIds: string[],
  deps: {
    getSharedIdsReferencing: (ids: string[]) => Promise<string[]>;
    getSharedIdsInheritingRelationshipFrom: (ids: string[]) => Promise<string[]>;
  }
): Promise<string[]> {
  const seen = new Set(sharedIds);
  const closure: string[] = [];

  // Layer 1: entities that reference the updated entities directly.
  const direct = collectNew(await deps.getSharedIdsReferencing(sharedIds), seen);
  closure.push(...direct);

  // Layer 2: entities that inherit a relationship from a direct referencer.
  // We only denormalize two hops, so we stop here instead of chasing further.
  if (direct.length > 0) {
    const inheriting = collectNew(await deps.getSharedIdsInheritingRelationshipFrom(direct), seen);
    closure.push(...inheriting);
  }

  return closure;
}

@PrivilegedJob()
class DenormalizeEntitiesHandler extends UwaziJobHandler<Params> {
  public constructor(private deps: JobDependencies) {
    super();
  }

  protected async handle(_heartbeat: HeartbeatCallback, params: Params, _jobInfo: JobInfo) {
    const sharedIds =
      params.kind === 'thesaurus'
        ? await this.deps.entitiesDS.getSharedIdsUsingThesaurus(params.thesaurusId, params.valueIds)
        : await computeReferencingClosure(
            await this.rootsAffectingReferencers(params),
            this.deps.entitiesDS
          );

    const chunks = ArrayUtils.splitInChunks(sharedIds, 100);
    const chunkParams = DenormalizeEntitiesHandler.withoutChanges(params);

    await this.deps.jobsDispatcher.dispatchMany(async dispatch =>
      chunks.forEach(chunk =>
        dispatch(DenormalizeEntitiesChunkHandler, { ...chunkParams, sharedIds: chunk })
      )
    );
  }

  /**
   * The updated entities whose referencers may hold a stale copy of them. Finding the referencers
   * reads the whole tenant, so entities whose changes no referencer copies are dropped first.
   */
  private async rootsAffectingReferencers(params: DenormalizeRelationshipsParams) {
    if (!params.changes) {
      return params.sharedIds;
    }

    const changes = params.changes.map(props => new EntityChanges(props));
    const inheritedPropertyIds = await this.inheritedPropertyIds(changes);

    return changes
      .filter(change => change.affectsReferencers(inheritedPropertyIds))
      .map(change => change.sharedId);
  }

  private async inheritedPropertyIds(changes: EntityChanges[]): Promise<Set<string>> {
    const changedIds = new Set(changes.flatMap(change => change.propertyIds));
    if (changedIds.size === 0) {
      return new Set();
    }

    const changedProperties = (await this.deps.templatesDS.getAllProperties()).filter(property =>
      changedIds.has(property.id)
    );
    const inherited = await this.deps.templatesDS.getPropertiesBeingInherited(changedProperties);

    return new Set(inherited.map(property => property.id));
  }

  /** The chunks only need the sharedIds to denormalize, not what changed in their roots. */
  private static withoutChanges(params: Params) {
    if (params.kind === 'thesaurus') {
      return params;
    }
    const { changes: _changes, ...rest } = params;
    return rest;
  }
}

export { DenormalizeEntitiesHandler, computeReferencingClosure };
