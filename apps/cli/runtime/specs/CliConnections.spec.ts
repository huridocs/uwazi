import type pg from 'pg';
import { config } from '#api/config.js';
import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import { Redis } from '#api/infrastructure/Redis.js';
import { DB } from '#api/odm/index.js';
import { CliConnections } from '../CliConnections.js';

const MONGOOSE_CONNECTED = 1;
const MONGOOSE_DISCONNECTED = 0;

describe('CliConnections', () => {
  afterEach(async () => {
    await CliConnections.close();
    jest.restoreAllMocks();
  });

  it('should open MongoDB and leave Redis closed when not needed', async () => {
    await CliConnections.open({ redis: false, sessions: false });

    expect(DB.getConnection().readyState).toBe(MONGOOSE_CONNECTED);
    expect(Redis.redisClient).toBeUndefined();
  });

  it('should open Redis when needed', async () => {
    await CliConnections.open({ redis: true, sessions: false });

    expect(Redis.redisClient).toEqual(expect.objectContaining({ connected: true }));
  });

  describe('PostgreSQL reads', () => {
    const primary = { host: config.postgres.host, port: config.postgres.port };
    const replica = { host: 'replica.internal', port: 5001 };

    const connectionOf = (pool: pg.Pool) => {
      const { host, port, user } = (pool as unknown as { options: pg.PoolConfig }).options;
      return { host, port, user };
    };

    const knexConnection = () => {
      const { host, port, user } = PostgresDB.knex.client.config.connection;
      return { host, port, user };
    };

    afterEach(() => {
      config.postgres.read = undefined;
    });

    it('should send the reads of a replica route to the replica when one is configured', async () => {
      config.postgres.read = replica;

      await CliConnections.open({ redis: false, sessions: false, database: 'replica' });

      const expected = { ...replica, user: config.postgres.app.user };
      expect(connectionOf(PostgresDB.pipelinedPool())).toEqual(expected);
      expect(connectionOf(PostgresDB.pool())).toEqual(expected);
      expect(knexConnection()).toEqual(expected);
    });

    it('should read from the primary when no replica is configured', async () => {
      await CliConnections.open({ redis: false, sessions: false, database: 'replica' });

      expect(connectionOf(PostgresDB.pipelinedPool())).toMatchObject(primary);
    });

    it('should read from the primary for a route that does not ask for the replica', async () => {
      config.postgres.read = replica;

      await CliConnections.open({ redis: false, sessions: false });

      expect(connectionOf(PostgresDB.pipelinedPool())).toMatchObject(primary);
    });

    it('should point back at the primary once closed', async () => {
      config.postgres.read = replica;
      await CliConnections.open({ redis: false, sessions: false, database: 'replica' });

      await CliConnections.close();

      expect(connectionOf(PostgresDB.pipelinedPool())).toMatchObject(primary);
    });
  });

  it('should close every connection', async () => {
    await CliConnections.open({ redis: true, sessions: false });

    await CliConnections.close();

    expect(DB.getConnection().readyState).toBe(MONGOOSE_DISCONNECTED);
    expect((Redis.redisClient as { connected?: boolean } | undefined)?.connected).toBeFalsy();
  });
});
