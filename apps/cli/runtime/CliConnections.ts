import { config } from '#api/config.js';

type BaseNeeds = {
  redis: boolean;
  /** Opens nothing: the session store is read through MongoDB or PostgreSQL. */
  sessions: boolean;
};

/** Reads the primary, which every write needs. */
type PrimaryNeeds = BaseNeeds & {
  database?: 'primary';
  postgresAdmin?: boolean;
  /** Creates and drops a throwaway database, so it needs the Postgres superuser. */
  scratchDatabase?: boolean;
};

/**
 * Reads a replica, where one is configured: for reports that can be slightly behind and would
 * otherwise load the primary. A replica refuses writes, so the admin pools are not available.
 */
type ReplicaNeeds = BaseNeeds & {
  database: 'replica';
  postgresAdmin?: never;
  scratchDatabase?: never;
};

type ConnectionNeeds = PrimaryNeeds | ReplicaNeeds;

class CliConnections {
  private static drivers?: ReturnType<typeof CliConnections.loadDrivers>;

  private static readingReplica = false;

  /**
   * MongoDB is always opened: tenants are read from the shared database. PostgreSQL needs no
   * opening, its pool connects lazily on first query: only where it points is decided here.
   */
  static async open({ redis, database }: ConnectionNeeds): Promise<void> {
    CliConnections.drivers ??= CliConnections.loadDrivers();
    const { DB, Redis, PostgresDB } = await CliConnections.drivers;

    if (database === 'replica' && config.postgres.read) {
      PostgresDB.setConfig({
        ...config.postgres.read,
        database: config.postgres.database,
        user: config.postgres.app.user,
        password: config.postgres.app.password,
      });
      CliConnections.readingReplica = true;
    }

    await DB.connect(config.DBHOST, config.DBAUTH);
    if (redis) {
      await Redis.connect();
    }
  }

  /**
   * Every open socket keeps Node alive, so a command that skips this never exits. Nothing was
   * opened when the drivers were never loaded.
   */
  static async close(): Promise<void> {
    if (!CliConnections.drivers) {
      return;
    }

    const { PostgresDB, Redis, DB } = await CliConnections.drivers;
    await Promise.allSettled([Redis.disconnect(), PostgresDB.disconnect(), DB.disconnect()]);

    if (CliConnections.readingReplica) {
      PostgresDB.resetConfig();
      CliConnections.readingReplica = false;
    }
  }

  /** Loaded on first open(): the drivers pull in most of the backend, which --help never needs. */
  private static async loadDrivers() {
    const [{ PostgresDB }, { Redis }, { DB }] = await Promise.all([
      import('#api/infrastructure/PostgresDB.js'),
      import('#api/infrastructure/Redis.js'),
      import('#api/odm/index.js'),
    ]);
    return { PostgresDB, Redis, DB };
  }
}

export { CliConnections };
export type { ConnectionNeeds };
