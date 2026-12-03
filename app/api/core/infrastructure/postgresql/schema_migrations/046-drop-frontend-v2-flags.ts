import type { PgDataMigration } from '#api/core/infrastructure/postgresql/PgDataMigration.js';

/*
 * Drops the positive frontend v2 flags from the tenant registry. Frontend v2 is the default;
 * `frontendv1` is the opt-out, so these keys are no longer read.
 *
 * Global: `tenants` and `archived_tenants` have no row level security. Safe to run twice: the
 * write only touches rows that still have one of the keys. No indexed data changes.
 */

const DROP_FLAGS = `
  "featureFlags"
    - 'themeCustomization'
    - 'featureFlagEntityViewerv2'
    - 'featureFlagLibraryV2'
`;

const STILL_PRESENT = `
  "featureFlags" IS NOT NULL
  AND (
    jsonb_exists("featureFlags", 'themeCustomization')
    OR jsonb_exists("featureFlags", 'featureFlagEntityViewerv2')
    OR jsonb_exists("featureFlags", 'featureFlagLibraryV2')
  )
`;

export const migration: PgDataMigration = {
  scope: 'global',

  description: 'Drop retired frontend v2 feature flags from the tenant registry',

  reindex: false,

  async up(ctx) {
    await ctx.knex.raw(`UPDATE tenants SET "featureFlags" = ${DROP_FLAGS} WHERE ${STILL_PRESENT}`);
    await ctx.knex.raw(
      `UPDATE archived_tenants SET "featureFlags" = ${DROP_FLAGS} WHERE ${STILL_PRESENT}`
    );
  },
};
