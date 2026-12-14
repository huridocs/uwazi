import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { PostgresTenantsDataSource } from '../PostgresTenantsDataSource.js';

describe('PostgresTenantsDataSource', () => {
  let sut: PostgresTenantsDataSource;

  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  beforeEach(() => {
    sut = new PostgresTenantsDataSource(() => PostgresDB.knex);
  });

  it('should return no tenants against a fresh database without the registry table', async () => {
    const pool = testingEnvironment.pg.pool!;
    await pool.query('ALTER TABLE tenants RENAME TO tenants_off');
    try {
      await expect(sut.all()).resolves.toEqual([]);
    } finally {
      await pool.query('ALTER TABLE tenants_off RENAME TO tenants');
    }
  });
});
