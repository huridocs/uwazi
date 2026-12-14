import { config } from '#api/config.js';
import { CliTenancy } from '../CliTenancy.js';

jest.mock('#api/tenants/infrastructure/TenantsDataSourceFactory.js', () => ({
  TenantsDataSourceFactory: {
    default: () => ({ all: async () => [] }),
  },
}));

describe('CliTenancy.all on a single-tenant instance', () => {
  it('returns the configured default tenant when the registry has no rows', async () => {
    const all = await CliTenancy.all();

    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      name: config.defaultTenant.name,
      dbName: config.defaultTenant.dbName,
      indexName: config.defaultTenant.indexName,
    });
  });
});
