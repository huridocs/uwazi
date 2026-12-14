// Force Mongo defaults for the test suite.
//
// `app/api/config.ts` now defaults the app to Postgres (QUEUE_BACKEND,
// SYSTEM_JOBS_BACKEND, SESSIONS_BACKEND, TENANTS_BACKEND and
// FEATURE_FLAG_POSTGRES_CORE), but the test suite is Mongo-first and opts into
// Postgres per-spec (via `{ postgres: true }`, `featureFlags.postgresCore: true`,
// or an explicit `config.<backend> = 'postgres'`).
//
// This is a `setupFiles` entry, so it runs before `app/api/config.ts` is first
// imported. config.ts reads these at module load and is cached per worker, so
// they must be in place before that first import.
process.env.QUEUE_BACKEND = 'mongo';
process.env.SYSTEM_JOBS_BACKEND = 'mongo';
process.env.SESSIONS_BACKEND = 'mongo';
process.env.TENANTS_BACKEND = 'mongo';
process.env.FEATURE_FLAG_POSTGRES_CORE = 'false';
