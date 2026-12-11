# Migrations

**Read this when:** you are adding or changing a migration, writing code that reads or writes a
table, column or field this branch adds, or judging whether a change is safe to deploy.

> **New code serves traffic before the migration runs.** A Postgres schema migration ships in a
> release of its own, one release before any code that reads or writes what it adds. CI enforces
> this — see [Backward compatibility](#backward-compatibility).

## Three kinds

**Postgres schema migrations** change the structure of the PostgreSQL database — tables, columns,
indexes, constraints. They are plain SQL.

**Postgres data migrations** change rows. They are TypeScript, live in the same numbered sequence as
the schema migrations, and declare a **scope**: `'tenant'` runs once per tenant, `'global'` runs once
for the whole database.

**Mongo data migrations** change MongoDB documents and run once per tenant. They are being phased out
with MongoDB. Write one only when the fix must also reach tenants that have not moved to Postgres
yet. Each declares `requiresSchema`, the lowest Postgres schema version it needs: the runner stops at
the first Mongo migration whose requirement is not deployed, and everything behind it waits — set it
to what the migration actually needs, not to the newest version on offer.

A fix that has to land in both databases is **two migrations**, one of each kind. They do not share
code.

**Always scaffold with `yarn add-migration`.** The generator picks the next number by reading the
directory, so hand-written numbers collide, and it puts every file where the runner expects it.

**The generated spec fails on purpose** — it asserts something false. That is the red you start
from: replace it with a real assertion about the data before you write the migration. A generated
Mongo migration also rejects; a generated Postgres data migration does nothing instead, because every
test database runs the whole Postgres sequence and a rejecting one would break every Postgres spec.
Its run-twice and empty-table checks fail until you list the tables the migration touches; after
that they are real.

**`reindex`** is a decision, not boilerplate: set it when the migration changes data that
Elasticsearch indexes. Getting it wrong leaves search serving stale results with no error anywhere.

## How a Postgres data migration runs

### Scope

Since each tenant used to have its own database, keys are unique **per tenant**, not across the
database: the same `_id` can belong to several tenants. A data migration is therefore written for
one tenant at a time, and the database keeps it there.

- **`scope: 'tenant'`** — what the generator writes, and the right one for nearly every
  change. The runner calls `up` once per registered tenant, in name order, one after the other. It
  runs as the application user, so **row level security applies**: every statement sees only
  `ctx.tenantId`'s rows. Entity permissions are switched off; only tenant isolation applies. The
  database is reached only through `ctx.transaction(async trx => ...)`, which scopes each
  transaction to the tenant the way the application does. A tenant migration cannot change the
  schema.
- **`scope: 'global'`** — runs once, as the table owner, with `ctx.knex` and no RLS: nothing stops
  one tenant's rows from mixing with another's. Use it only for tables without row level security
  (`jobs`, `http_sessions`, `tenants`, `tenants_version`) or work that has to see every tenant at
  once. Every join and subquery then matches on `tenant_id` as well as on the key.

### Transactions

The runner opens no transaction of its own, and a tenant migration has no connection outside
`ctx.transaction`: every statement runs inside one. A small fix is one call. A large backfill calls
it several times, committing in batches — by key range — so no single transaction holds locks for
long. Each call commits or rolls back on its own.

### Success and failure

A migration is applied when it has succeeded **for every tenant**; only then is it recorded. The
runner tries every tenant even when one fails, and reports the ones that failed in a single error.
Nothing is recorded for the migration, and the migrations after it in the sequence do not run: one
tenant with bad data stops the sequence for everyone, which keeps the order of schema and data
changes the same in every tenant.

The migration job is retried up to three times, five minutes after each failure. **A retry runs
the migration again for every tenant**, including the ones that succeeded, and finds in place every
transaction the failed run committed. Progress per tenant is not tracked. A retry loads the
migration file as it is on disk then, so a fix to the migration itself is picked up without
restarting the worker.

After the third failure the job is marked failed and stays in the queue. **A failed migration job
blocks every later `yarn migrate --new --async`**, which reports it as already queued: once the
cause is fixed, delete the failed `MigrationJob` from the jobs store, then dispatch again.

### Safe to run twice

So **every Postgres data migration must be safe to run twice**: select only the rows still in the
old shape, and make each write a no-op on rows already converted. The generated spec checks it:
run the migration, take the touched tables, run it again, and expect the same tables.

### Heartbeat and reindex

The runner sends a heartbeat after each tenant. A long migration also calls `ctx.heartbeat()`
while it works, or the job running it is taken for dead and started again elsewhere. A tenant
migration that changes indexed data calls `ctx.reindex()`, derived from the rows it changed, so
only those tenants are reindexed; a global one passes the tenants to `ctx.reindex(tenantIds)`.

The reindex runs in a migration job of its own, dispatched once the migrations are applied, with
the tenants in its params: a reindex that fails is retried on its own, and a tenant stays in
maintenance mode until its reindex succeeds.

### Monitoring

Every run logs structured events (`event`, `delta`, `migrationName`, `scope`):
`pg_data_migration.started`, `.tenant.started`, `.tenant.succeeded`, `.tenant.failed`,
`.completed`, `.failed`, and `pg_schema_migration.applied`. The tenant an entry is about is in
`migrationTenant`; durations are in `durationMs`, and a failure's SQLSTATE in `errorCode`. Every
`yarn migrate` run has its own `correlation_id`, carried by every job of the run.

## Writing for a database every tenant shares

All tenants live in the same tables, separated by `tenant_id`.

- **Never change the schema and backfill in the same transaction.** DDL holds an exclusive lock on
  the table until commit, so a backfill inside it locks the table for its whole duration. Add the
  new shape in a schema migration, backfill in a data migration, remove the old shape in a later
  release.
- **Keep transactions short on large tables.** A long transaction holds row locks against live
  traffic, stops vacuum across the whole database, and loses all its work on one failure. Every
  migration connection has a lock timeout and a statement timeout, so a migration that collides
  with traffic fails fast instead of stalling the application; override them with `SET LOCAL` only
  when a statement needs longer.
- **Changing one key of a JSONB value rewrites the whole value.** Large JSONB backfills are expensive
  in time and in dead rows; batch them.
- **It must be a fast no-op on an empty database.** Fresh installs and every test database run the
  whole sequence.

## Raw writes skip the application

A migration writes straight to tables. Nothing the application does around a write happens:
Elasticsearch is not updated, sync update logs are not written so remote instances never see the
change, denormalized copies of the value elsewhere are not refreshed, and nothing reaches the
activity log. Decide which of these matter for the change, and either handle them in the migration
or request a reindex. This applies to Mongo migrations too.

## Backward compatibility

Migrations and deployments are decoupled, and the order is fixed. A deploy:

1. stops the job workers;
2. **queues** the migration job (`yarn migrate --new --async`) — nothing is applied yet;
3. restarts the backends, two at a time, on the new version — **new code now serves traffic**;
4. starts the job workers, which only now pick up the migration job and apply the schema and data
   migrations.

So the new code always runs against the old schema first, for as long as the rollout and the
migration queue take, and the previous version keeps running against the new schema while the
backends restart. **Both versions of the code must work against the data throughout that window.**

The consequence for schema migrations is a hard rule: **a new Postgres schema migration ships in a
release of its own, before the code that reads or writes what it adds.** Code that inserts a new
column, filters on it or reads it from a new table fails in production until the migration lands;
a passing test suite does not show it, because every test database runs the whole sequence first.
The `Schema migration release` CI check fails a pull request that adds a schema migration together
with anything other than the migration's own files, the blank state dump, `package.json` and docs.
When the code genuinely does not depend on the migration, label the pull request
`schema-migration-with-code`.

In practice:

- Add before you remove. A field is added and populated in one migration; the old field is dropped
  in a later one, after the code that read it is gone.
- Never rename in place — that is a drop and an add at the same instant, and there is no instant
  when both versions of the code are happy.
- Write code that tolerates both shapes while the window is open, including a table that is half
  backfilled.
- Splitting one logical change across two or three migrations, shipped in different releases, is
  normal and correct here.

Migrations only go forward. Rolling the code back does not roll the data back, so the previous
version of the code must cope with what the migration produced.

Once a migration has shipped, **it has run in production and its result is a fact.** Do not edit it
to fix a mistake — the environments that already ran it will never run it again. Write another
migration.

## Do not import production code

A migration works with **raw tables and collections and its own types**, declared alongside it.

> Never import a domain model, DataSource, DAO, service, table helper or shared schema into a
> migration.

The reason is that a migration is pinned to a moment in time and production code is not. A migration
must keep doing the same thing years from now, against the data as it was when the migration was
written. If it borrows a production type, a later change to that type silently changes what the
migration means — or breaks a migration that ran correctly two years ago for every environment that
has not run it yet. Declare the tables, columns and shapes you touch yourself, however duplicative
that feels.

The same reasoning as `testing.md`'s rule against building assertions from production code: the
migration and the model must be able to drift apart.

## Testing

Migrations are tested, and the generated spec already has the shape — fill it in rather than
inventing one.

Set fixtures up in the _old_ shape, run the migration, assert on the raw table or collection in the
new shape. Cover the cases the migration must survive:

- rows already in the new shape, rows missing the field entirely, and an empty table;
- **at least two tenants** for a Postgres migration, asserting each ends up right and neither
  receives the other's data — run it with `testingEnvironment.pg.runDataMigration(migration,
tenants)`, which goes through the same runner as production;
- **running it twice** gives the same result as running it once.

Keep the generated checks honest: that the number is what you expect, and that `reindex` was set
deliberately rather than left at its default.

A Postgres data migration over a large table is run against a production-sized copy of the data
before it ships, and its duration noted. Timing is what decides whether it needs batching — not a
guess.

## Running

- `yarn migrate --new` — run pending migrations of all three kinds, through the migration job, which
  reindexes the tenants that need it. Add `--async` to queue the job instead of running it inline.
- `yarn migrate` — the legacy runner: Mongo data migrations only, never Postgres ones.
- `yarn migrate --status` — list what is pending in both databases; applies nothing.
- `yarn migrate-and-reindex` — the legacy runner, then a full reindex.
- `yarn reindex` — Elasticsearch only.

Long migrations run through the asynchronous migration job, not inline in a deploy.
