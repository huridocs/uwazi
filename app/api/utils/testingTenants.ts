import { config } from '#api/config.js';
import { Tenant, tenants } from '#api/tenants/tenantContext.js';

const originalCurrentFN = tenants.current.bind(tenants);

let mockedTenant: Partial<Tenant>;

const testingTenants = {
  mockCurrentTenant(tenant: Partial<Tenant>) {
    mockedTenant = tenant;
    // Tests are Mongo-first and opt into Postgres via `{ postgres: true }` plus an
    // explicit `featureFlags.postgresCore: true`. The app default flipped to Postgres,
    // so inheriting it here would silently route every spec without a flag to Postgres.
    mockedTenant.featureFlags = mockedTenant.featureFlags || {
      ...config.defaultTenant.featureFlags,
      postgresCore: false,
    };
    tenants.current = () => <Tenant>mockedTenant;
  },

  current() {
    return mockedTenant as Tenant;
  },

  changeCurrentTenant(changes: Partial<Tenant>) {
    mockedTenant = {
      ...mockedTenant,
      ...changes,
      featureFlags: {
        ...changes.featureFlags,
      },
    };
  },

  restoreCurrentFn() {
    tenants.current = originalCurrentFN;
  },

  createTenant(partial: Partial<Tenant>) {
    return {
      name: '',
      dbName: '',
      indexName: '',
      uploadedDocuments: '',
      attachments: '',
      customUploads: '',
      activityLogs: '',
      ...partial,
    };
  },
};

export { testingTenants };
