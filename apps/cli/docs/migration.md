# migration

Cuts a self-hosted instance over from MongoDB to PostgreSQL. Shared options, output and exit codes
are in the [README](../README.md).

| Command               | Tenancy | Does                                                                |
| --------------------- | ------- | ------------------------------------------------------------------- |
| `cutover-to-postgres` | none    | Copies every Mongo collection, job, session and tenant into Postgres |

## cutover-to-postgres

```sh
yarn uwazi cutover-to-postgres
yarn uwazi cutover-to-postgres --force --settle-seconds 30 --settle-timeout 600
```

No request. In one run it copies:

1. the shared `sessions` collection into `http_sessions` and the shared `jobs` collection into
   `jobs`, one row per job keeping its queue state and a `tenant_id` derived from its namespace
   (`null` for system jobs);
2. every tenant, one after the other. For each it sets maintenance, activates `postgresCore`,
   waits for the tenant's Mongo database to go quiet, copies every `postgresCore` collection, then
   clears maintenance. A tenant that fails is rolled back (flag deactivated, maintenance cleared)
   and the command continues with the next;
3. the tenant registry and archives into the Postgres `tenants` and `archived_tenants` tables,
   after the flag flips, so Postgres records `postgresCore: true`.

On a self-hosted instance, stop the Uwazi backend and all queue workers first so nothing writes to
Mongo while it copies, run the command, then restart them. With everything stopped the write fence
is quiet immediately and `--settle-seconds` defaults to 0, so the quiet wait is skipped.

On success it prints:

```json
{
  "sessions": { "copied": 2, "alreadyPresent": 0 },
  "jobs": { "copied": 5, "alreadyPresent": 0 },
  "tenants": { "copied": 1, "alreadyPresent": 0 },
  "archivedTenants": { "copied": 0, "alreadyPresent": 0 },
  "migrated": [{ "name": "acme", "collectionsMigrated": 33 }],
  "failed": []
}
```

| Field             | Meaning                                                     |
| ----------------- | ----------------------------------------------------------- |
| `sessions`        | HTTP sessions copied from the shared database               |
| `jobs`            | Queue jobs copied from the shared database                  |
| `tenants`         | Tenant registry rows copied                                 |
| `archivedTenants` | Archived tenant rows copied                                 |
| `migrated`        | Every tenant that cut over, with how many collections moved |
| `failed`          | Every tenant that failed, with why                          |

### Flags

| Flag               | Meaning                                                                   |
| ------------------ | ------------------------------------------------------------------------- |
| `--force`          | Copy collections even when the Postgres table already has data            |
| `--settle-seconds` | Seconds without a Mongo write before copying a tenant (default 0)       |
| `--settle-timeout` | Seconds to wait for a tenant to become quiet before failing (default 300) |

### Failure

When any tenant fails the command exits non-zero (`cutover.incomplete`, exit 1) and lists the
failed tenants and their errors. Tenants that already succeeded stay migrated.

A tenant that fails mid-copy can leave some of its collections partly copied, because each
collection is written in batches. A re-run skips every collection that already has rows in
Postgres, so a partly copied collection would be skipped and stay incomplete. Before retrying,
clear the failed tenant's Postgres data so the copy starts clean:

```sh
yarn uwazi db clear --tenant acme
```

`db clear` deletes every Postgres row of the tenant and leaves the registry row (and its
`postgresCore` flag) untouched; see [db](./db.md). It writes through the admin/migrator pool, so
it needs `POSTGRES_USER` and `POSTGRES_PASSWORD`. Fix the failure, clear the failed tenant, then
re-run the cutover.

### Cost

It reads every Mongo collection of every tenant once, plus the shared sessions, jobs and tenant
registry, and writes to Postgres. Stop the Uwazi backend and workers first so nothing writes while
it copies; each tenant is also put under maintenance while its collections are copied as a guard.

Errors: the codes every command can return, plus `cutover.incomplete`.
