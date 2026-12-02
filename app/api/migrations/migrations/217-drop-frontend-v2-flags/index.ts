import { Db } from 'mongodb';

// The migration loader reads `default`. A named export would not run.

// Mirrors config.SHARED_DB. The tenant registry is not in the per-tenant database this runner
// passes in, so the shared database is reached from the same client.
const sharedDbName = () =>
  process.env.NODE_ENV === 'test' ? 'uwazi_shared_db_testing' : 'uwazi_shared_db';

const retiredFlags = {
  'featureFlags.themeCustomization': '',
  'featureFlags.featureFlagEntityViewerv2': '',
  'featureFlags.featureFlagLibraryV2': '',
};

const stillPresent = {
  $or: [
    { 'featureFlags.themeCustomization': { $exists: true } },
    { 'featureFlags.featureFlagEntityViewerv2': { $exists: true } },
    { 'featureFlags.featureFlagLibraryV2': { $exists: true } },
  ],
};

// The driver types hide `client`. The runner only hands this tenant's Db, and the registry
// lives in the shared database on the same client.
const sharedDatabase = (db: Db): Db => {
  const { client } = db as Db & { client?: { db(name: string): Db } };
  if (!client) {
    throw new Error('drop-frontend-v2-flags needs the Mongo client to reach the shared database');
  }
  return client.db(sharedDbName());
};

// eslint-disable-next-line import/no-default-export
export default {
  delta: 217,

  name: 'drop-frontend-v2-flags',

  description: 'Drop retired frontend v2 feature flags from the tenant registry',

  reindex: false,

  requiresSchema: 0,

  async up(db: Db) {
    process.stdout.write(`${this.name}...\r\n`);
    const shared = sharedDatabase(db);
    await shared.collection('tenants').updateMany(stillPresent, { $unset: retiredFlags });
    await shared.collection('archives').updateMany(stillPresent, { $unset: retiredFlags });
    this.reindex = false;
  },
};
