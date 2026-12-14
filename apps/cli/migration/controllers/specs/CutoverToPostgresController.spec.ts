import { copyArchivedTenants } from '#api/core/infrastructure/postgresql/migrations/copyArchivedTenants.js';
import { copyHttpSessions } from '#api/core/infrastructure/postgresql/migrations/copyHttpSessions.js';
import { copyJobs } from '#api/core/infrastructure/postgresql/migrations/copyJobs.js';
import { copyTenants } from '#api/core/infrastructure/postgresql/migrations/copyTenants.js';
import { runMigrationConfig } from '#api/core/infrastructure/postgresql/migrations/runMigrationConfig.js';
import { tenants } from '#api/tenants/index.js';
import { TenantUseCasesFactory } from '#api/tenants/infrastructure/TenantUseCasesFactory.js';
import { TenantsDataSourceFactory } from '#api/tenants/infrastructure/TenantsDataSourceFactory.js';
import { CutoverIncomplete } from '../../errors/CutoverIncomplete.js';
import { CutoverToPostgresController } from '../CutoverToPostgresController.js';
import { CliTenancy } from '../../../tenancy/CliTenancy.js';

jest.mock('#api/config.js', () => ({
  config: { SHARED_DB: 'uwazi_shared_db', tenantsPollIntervalSeconds: 30 },
}));

jest.mock('#api/odm/index.js', () => ({
  DB: { mongodb_Db: jest.fn(() => ({})) },
}));

jest.mock('#api/tenants/index.js', () => ({
  tenants: {
    tenants: {},
    run: jest.fn(),
    current: jest.fn(),
  },
}));

jest.mock('../../../tenancy/CliTenancy.ts', () => ({
  CliTenancy: {
    all: jest.fn(),
  },
}));

jest.mock('#api/tenants/infrastructure/TenantUseCasesFactory.js', () => ({
  TenantUseCasesFactory: {
    setTenantMaintenance: jest.fn(),
    setTenantFeatureFlags: jest.fn(),
  },
}));

jest.mock('#api/tenants/infrastructure/TenantsDataSourceFactory.js', () => ({
  TenantsDataSourceFactory: {
    default: jest.fn(),
  },
}));

const mockWaitUntilQuiet = jest.fn();

jest.mock('#api/core/infrastructure/postgresql/migrations/TenantWriteFence.js', () => ({
  TenantWriteFence: jest.fn().mockImplementation(() => ({
    start: jest.fn(),
    waitUntilQuiet: mockWaitUntilQuiet,
    assertNoWrites: jest.fn(),
    stop: jest.fn(),
  })),
}));

jest.mock('#api/core/infrastructure/postgresql/migrations/runMigrationConfig.js', () => ({
  runMigrationConfig: jest.fn(),
}));

jest.mock('#api/core/infrastructure/postgresql/migrations/copyHttpSessions.js', () => ({
  copyHttpSessions: jest.fn(),
}));

jest.mock('#api/core/infrastructure/postgresql/migrations/copyJobs.js', () => ({
  copyJobs: jest.fn(),
}));

jest.mock('#api/core/infrastructure/postgresql/migrations/copyTenants.js', () => ({
  copyTenants: jest.fn(),
}));

jest.mock('#api/core/infrastructure/postgresql/migrations/copyArchivedTenants.js', () => ({
  copyArchivedTenants: jest.fn(),
}));

jest.mock('#api/core/infrastructure/postgresql/migrations/collections.js', () => ({
  COLLECTIONS: { thesauri: {}, templates: {} },
  FLAG_GROUPS: { postgresCore: ['thesauri', 'templates'] },
}));

const maintenanceExecute = jest.fn(async (_input: unknown) => ({}));
const featureFlagsExecute = jest.fn(async (_input: unknown) => ({}));

const mockTenants = () => {
  (CliTenancy.all as jest.Mock).mockResolvedValue([{ name: 'tenantA' }, { name: 'tenantB' }]);
};

const mockTenantRun = () => {
  (tenants.run as jest.Mock).mockImplementation(async (cb: () => Promise<void>, name: string) => {
    (tenants.current as jest.Mock).mockReturnValue({ dbName: name });
    await cb();
  });
};

const mockUseCases = () => {
  maintenanceExecute.mockImplementation(async () => ({}));
  featureFlagsExecute.mockImplementation(async () => ({}));
  (TenantUseCasesFactory.setTenantMaintenance as jest.Mock).mockReturnValue({
    execute: maintenanceExecute,
  });
  (TenantUseCasesFactory.setTenantFeatureFlags as jest.Mock).mockReturnValue({
    execute: featureFlagsExecute,
  });
};

const getByName = jest.fn();

const mockRegistry = () => {
  getByName.mockResolvedValue({ name: 'registered' });
  (TenantsDataSourceFactory.default as jest.Mock).mockReturnValue({ getByName });
};

const mockCopies = () => {
  (runMigrationConfig as jest.Mock).mockResolvedValue({
    migrated: 1,
    orphansSkipped: 0,
    skipped: false,
  });
  (copyHttpSessions as jest.Mock).mockResolvedValue({ copied: 3, alreadyPresent: 0 });
  (copyJobs as jest.Mock).mockResolvedValue({ copied: 5, alreadyPresent: 0 });
  (copyTenants as jest.Mock).mockResolvedValue({ copied: 2, alreadyPresent: 0 });
  (copyArchivedTenants as jest.Mock).mockResolvedValue({ copied: 0, alreadyPresent: 0 });
};

describe('CutoverToPostgresController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTenants();
    mockTenantRun();
    mockUseCases();
    mockRegistry();
    mockCopies();
  });

  it('copies every tenant and the shared data after the flag flips', async () => {
    const result = await CutoverToPostgresController.handle({ settleSeconds: 1 });

    expect(result.migrated).toEqual([
      { name: 'tenantA', collectionsMigrated: 2 },
      { name: 'tenantB', collectionsMigrated: 2 },
    ]);
    expect(result.failed).toEqual([]);
    expect(result.sessions).toEqual({ copied: 3, alreadyPresent: 0 });
    expect(result.jobs).toEqual({ copied: 5, alreadyPresent: 0 });
    expect(result.tenants).toEqual({ copied: 2, alreadyPresent: 0 });

    expect(maintenanceExecute.mock.calls.map(call => call[0])).toEqual([
      { name: 'tenantA', maintenance: true },
      { name: 'tenantA', maintenance: false },
      { name: 'tenantB', maintenance: true },
      { name: 'tenantB', maintenance: false },
    ]);

    expect(featureFlagsExecute.mock.calls.map(call => call[0])).toEqual([
      { name: 'tenantA', featureFlags: { postgresCore: true } },
      { name: 'tenantB', featureFlags: { postgresCore: true } },
    ]);
  });

  it('copies a tenant with no registry row without flipping flags or maintenance', async () => {
    getByName.mockResolvedValue(undefined);

    const result = await CutoverToPostgresController.handle({ settleSeconds: 1 });

    expect(result.migrated).toEqual([
      { name: 'tenantA', collectionsMigrated: 2 },
      { name: 'tenantB', collectionsMigrated: 2 },
    ]);
    expect(result.failed).toEqual([]);
    expect(maintenanceExecute).not.toHaveBeenCalled();
    expect(featureFlagsExecute).not.toHaveBeenCalled();
  });

  it('deactivates the flag and clears maintenance for a tenant that fails', async () => {
    (runMigrationConfig as jest.Mock).mockImplementation(
      async ({ tenantId }: { tenantId: string }) => {
        if (tenantId === 'tenantB') {
          throw new Error('insert failed');
        }
        return { migrated: 1, orphansSkipped: 0, skipped: false };
      }
    );

    await expect(CutoverToPostgresController.handle({ settleSeconds: 1 })).rejects.toThrow(
      CutoverIncomplete
    );

    expect(featureFlagsExecute.mock.calls.map(call => call[0])).toContainEqual({
      name: 'tenantB',
      featureFlags: { postgresCore: false },
    });
    expect(maintenanceExecute.mock.calls.map(call => call[0])).toContainEqual({
      name: 'tenantB',
      maintenance: false,
    });
  });

  it('keeps postgresCore on when clearing maintenance fails after a successful copy', async () => {
    maintenanceExecute.mockImplementation(async (input: unknown) => {
      if ((input as { maintenance?: boolean }).maintenance === false) {
        throw new Error('clear failed');
      }
      return {};
    });

    await expect(CutoverToPostgresController.handle({ settleSeconds: 1 })).rejects.toThrow(
      CutoverIncomplete
    );

    expect(featureFlagsExecute.mock.calls.map(call => call[0])).toEqual([
      { name: 'tenantA', featureFlags: { postgresCore: true } },
      { name: 'tenantB', featureFlags: { postgresCore: true } },
    ]);
  });

  it('defaults settle-seconds to 0', async () => {
    await CutoverToPostgresController.handle({});

    expect(mockWaitUntilQuiet).toHaveBeenCalledTimes(2);
    expect(mockWaitUntilQuiet).toHaveBeenCalledWith({ quietMs: 0, timeoutMs: 300000 });
  });
});
