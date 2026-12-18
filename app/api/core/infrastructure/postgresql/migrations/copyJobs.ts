import { Db } from 'mongodb';
import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import type { CopyResult } from './copyHttpSessions.js';

const BATCH_SIZE = 50;
const SYSTEM_NAMESPACE = 'system';

type MongoJobDocument = {
  _id: unknown;
  queue: string;
  name: string;
  namespace: string;
  params?: unknown;
  lockedUntil?: number;
  createdAt: number;
  retryCount?: number;
  failed?: boolean;
  options?: Record<string, unknown>;
};

/**
 * A job's tenant scope is its namespace: tenant jobs use the tenant name, system jobs use
 * 'system' and belong to no tenant, so they get a null `tenant_id`.
 */
const toRow = (doc: MongoJobDocument): Record<string, unknown> => ({
  id: String(doc._id),
  queue: doc.queue,
  name: doc.name,
  namespace: doc.namespace,
  params: JSON.stringify(doc.params ?? {}),
  lockedUntil: doc.lockedUntil ?? 0,
  createdAt: doc.createdAt,
  retryCount: doc.retryCount ?? 0,
  failed: doc.failed ?? false,
  options: JSON.stringify(doc.options ?? {}),
  tenant_id: doc.namespace === SYSTEM_NAMESPACE ? null : doc.namespace,
});

const insertBatch = async (batch: Record<string, unknown>[]): Promise<number> => {
  if (!batch.length) {
    return 0;
  }
  const inserted: { id: string }[] = await PostgresDB.knex('jobs')
    .insert(batch)
    .onConflict('id')
    .ignore()
    .returning('id');
  return inserted.length;
};

type CopyTotals = { copied: number; seen: number; batch: Record<string, unknown>[] };

const takeDocument = async (state: CopyTotals, doc: MongoJobDocument): Promise<CopyTotals> => {
  const batch = [...state.batch, toRow(doc)];
  const seen = state.seen + 1;
  if (batch.length < BATCH_SIZE) {
    return { copied: state.copied, seen, batch };
  }
  return { copied: state.copied + (await insertBatch(batch)), seen, batch: [] };
};

/**
 * One pass over the shared Mongo `jobs` collection into the `jobs` table. Jobs keep their id and
 * queue state, and gain the `tenant_id` the queue adapter derives from their namespace. Rows
 * already stored are left as they are.
 */
const copyJobs = async (sharedDb: Db): Promise<CopyResult> => {
  const cursor = sharedDb.collection<MongoJobDocument>('jobs').find({}).batchSize(BATCH_SIZE);
  let state: CopyTotals = { copied: 0, seen: 0, batch: [] };

  for await (const doc of cursor) {
    state = await takeDocument(state, doc);
  }

  const copied = state.copied + (await insertBatch(state.batch));
  return { copied, alreadyPresent: state.seen - copied };
};

export { copyJobs };
