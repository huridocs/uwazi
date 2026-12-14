import { Db } from 'mongodb';
import { appContext } from '#api/utils/AppContext.js';
import { testingDB } from '#api/utils/testing_db.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { config } from '#api/config.js';
import { tenants } from '../tenantContext.js';
import { tenantsModel } from '../tenantsModel.js';

describe('tenantsContext', () => {
  describe('add', () => {
    it('should add defaults to tenant added', async () => {
      tenants.add({
        name: 'test-tenant',
        dbName: 'test-tenant-db',
        featureFlags: { sync: true },
      });
      await tenants.run(async () => {
        expect(tenants.current()).toMatchObject({
          ...config.defaultTenant,
          name: 'test-tenant',
          dbName: 'test-tenant-db',
          featureFlags: {
            ...config.defaultTenant.featureFlags,
            sync: true,
          },
        });
      }, 'test-tenant');
    });
  });

  describe('updateTenants', () => {
    let db: Db;
    const previousTenantsBackend = config.tenantsBackend;

    beforeAll(async () => {
      config.tenantsBackend = 'mongo';
      await testingDB.connect();
      testingEnvironment.setRequestId();
      db = testingDB.db(config.SHARED_DB);

      await db.collection('tenants').deleteMany({
        name: { $in: ['context-tenant-one', 'context-tenant-two'] },
      });
      await db.collection('tenants').insertMany([
        {
          name: 'context-tenant-one',
          dbName: 'tenant_one',
        },
        {
          name: 'context-tenant-two',
          dbName: 'tenant_two',
        },
      ]);
    });

    afterAll(async () => {
      config.tenantsBackend = previousTenantsBackend;
      // await for the debounce to finish
      await new Promise(resolve => {
        setTimeout(resolve, 1000);
      });
      await tenants.tearDownTenants();
      await db.collection('tenants').deleteMany({
        name: { $in: ['context-tenant-one', 'context-tenant-two'] },
      });
      await testingEnvironment.tearDown();
      jest.spyOn(appContext, 'get').mockRestore();
    });

    it('should udpate tenants with DB data', async () => {
      const model = await tenantsModel();
      await model.initialize();
      await tenants.updateTenants(model);

      expect(tenants.tenants['context-tenant-one'].dbName).toBe('tenant_one');
      expect(tenants.tenants['context-tenant-two'].dbName).toBe('tenant_two');
      await model.closeChangeStream();
    });
  });

  it('should merge telemetry config with the default when only partially overridden', async () => {
    tenants.add({
      name: 'test-tenant-telemetry',
      dbName: 'test-tenant-telemetry-db',
      featureFlags: { telemetry: { enabled: true } },
    });

    await tenants.run(async () => {
      expect(tenants.current().featureFlags?.telemetry).toEqual({
        enabled: true,
        sampleRate: config.defaultTenant.featureFlags!.telemetry!.sampleRate,
      });
    }, 'test-tenant-telemetry');
  });

  it('should default telemetry to disabled when not set on the tenant', async () => {
    tenants.add({
      name: 'test-tenant-no-telemetry',
      dbName: 'test-tenant-no-telemetry-db',
    });

    await tenants.run(async () => {
      expect(tenants.current().featureFlags?.telemetry).toEqual(
        config.defaultTenant.featureFlags!.telemetry
      );
    }, 'test-tenant-no-telemetry');
  });

  it('should merge prometheus config with the default when only partially overridden', async () => {
    tenants.add({
      name: 'test-tenant-prometheus',
      dbName: 'test-tenant-prometheus-db',
      featureFlags: { prometheus: { enabled: true } },
    });

    await tenants.run(async () => {
      expect(tenants.current().featureFlags?.prometheus).toEqual({
        enabled: true,
        sampleRate: config.defaultTenant.featureFlags!.prometheus!.sampleRate,
      });
    }, 'test-tenant-prometheus');
  });

  it('should only return tenants enabled for given feature flag', () => {
    tenants.add({
      name: 'test-tenant',
      dbName: 'test-tenant-db',
      featureFlags: { s3Storage: true },
    });

    tenants.add({
      name: 'test-tenant-2',
      dbName: 'test-tenant-db',
      featureFlags: { s3Storage: false },
    });

    const result = tenants.getTenantsForFeatureFlag('s3Storage');

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('test-tenant');
    expect(result[0].featureFlags?.s3Storage).toBeTruthy();
  });

  it('should inherit feature flag defaults when unset on the tenant', async () => {
    const featureFlag = 'sync' as const;

    tenants.add({
      name: 'test-tenant-flag-default',
      dbName: 'test-tenant-flag-default-db',
    });

    await tenants.run(async () => {
      expect(tenants.current().featureFlags?.[featureFlag]).toBe(
        config.defaultTenant.featureFlags![featureFlag]
      );
    }, 'test-tenant-flag-default');
  });

  it('should keep an explicit false feature flag even when the default is true', async () => {
    const featureFlag = 'sync' as const;
    const previousDefault = tenants.defaultTenant.featureFlags?.[featureFlag];

    tenants.defaultTenant.featureFlags = {
      ...tenants.defaultTenant.featureFlags,
      [featureFlag]: true,
    };

    try {
      tenants.add({
        name: 'test-tenant-flag-false',
        dbName: 'test-tenant-flag-false-db',
        featureFlags: { [featureFlag]: false },
      });

      await tenants.run(async () => {
        expect(tenants.current().featureFlags?.[featureFlag]).toBe(false);
      }, 'test-tenant-flag-false');
    } finally {
      tenants.defaultTenant.featureFlags = {
        ...tenants.defaultTenant.featureFlags,
        [featureFlag]: previousDefault,
      };
    }
  });
});
