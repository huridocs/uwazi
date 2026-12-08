import { ObjectId } from 'mongodb';
import { IdGeneratorFactory } from '#api/core/infrastructure/factories/IdGeneratorFactory.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { PostgresDB } from '#api/infrastructure/PostgresDB.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingPG } from '#api/utils/testing_pg.js';
import { DefaultLanguageMissingError } from '#api/core/infrastructure/mongodb/errors/settingsErrors.js';
import { Settings } from '#api/core/domain/settings/Settings.js';
import { AccessContext } from '#api/core/domain/entityAccessPolicy/AccessContext.js';
import { PostgresTransactionManager } from '../../common/PostgresTransactionManager.js';
import { PostgresSettingsDataSource } from '../PostgresSettingsDataSource.js';
import { SettingsVersionConflict } from '#api/core/application/settings/SettingsVersionConflict.js';

const TENANT_ID = 'test-tenant';
const SETTINGS_ID = new ObjectId().toHexString();

const managerFor = (tenantId: string) =>
  new PostgresTransactionManager(PostgresDB.pipelinedPool(), tenantId, LoggerFactory.forTests());

const makeDS = (
  tenantId = TENANT_ID,
  overrides?: Partial<ConstructorParameters<typeof PostgresSettingsDataSource>[0]>
) =>
  new PostgresSettingsDataSource({
    tenantId,
    pgTransactionManager: managerFor(tenantId),
    accessContext: AccessContext.system(),
    idGenerator: IdGeneratorFactory.default(),
    ...overrides,
  });

const seedEnglish = async () => {
  const ds = makeDS();
  await ds.update(
    new Settings({
      _id: SETTINGS_ID,
      languages: [{ key: 'en', label: 'English', default: true }],
    })
  );
  return ds;
};

beforeAll(async () => {
  await testingEnvironment.setUp({}, { postgres: true });
});

beforeEach(async () => {
  await testingEnvironment.setUp({});
  await testingPG.clear(['settings']);
});

afterAll(async () => {
  await testingEnvironment.tearDown();
});

const seedNamedCollection = async () => {
  const ds = makeDS();
  await ds.update(
    new Settings({
      _id: SETTINGS_ID,
      site_name: 'Uwazi',
      customCSS: 'body { color: red }',
      dateFormat: 'YYYY',
    })
  );
  return ds;
};

const renameSite = async (ds: PostgresSettingsDataSource) => {
  const current = await ds.get();
  current.apply({ site_name: 'Renamed' }, () => 'unused');
  return ds.update(current);
};

const renamedSnapshot = {
  _id: SETTINGS_ID,
  site_name: 'Renamed',
  customCSS: 'body { color: red }',
  dateFormat: 'YYYY',
};

const snapshotOf = (settings: Settings) => ({
  _id: settings._id,
  site_name: settings.site_name,
  customCSS: settings.customCSS,
  dateFormat: settings.dateFormat,
});

describe('PostgresSettingsDataSource', () => {
  it('should update and read the tenant singleton, preserving unmentioned keys', async () => {
    const ds = await seedNamedCollection();
    await renameSite(ds);
    expect(snapshotOf(await ds.get())).toEqual(renamedSnapshot);
  });

  it('should throw when getting a missing singleton', async () => {
    await expect(makeDS().get()).rejects.toThrow('Settings not found');
  });

  it('should mint an id from IdGenerator when creating a singleton without one', async () => {
    const ds = makeDS(TENANT_ID, { idGenerator: { generate: () => 'aaaaaaaaaaaaaaaaaaaaaaaa' } });
    await ds.update(new Settings({ site_name: 'Minted' }));

    const settings = await ds.get();
    expect(settings._id).toBe('aaaaaaaaaaaaaaaaaaaaaaaa');
    expect(settings.site_name).toBe('Minted');
  });

  it('should project languages without loading customCSS', async () => {
    const ds = makeDS();
    await ds.update(
      new Settings({
        _id: SETTINGS_ID,
        languages: [{ key: 'en', label: 'English', default: true }],
        customCSS: 'HUGE',
        mailerConfig: 'smtp://secret',
      })
    );

    const languages = await ds.readLanguages();
    expect(languages).toEqual([{ key: 'en', label: 'English', default: true }]);
  });

  it('should read a feature slice and sync config', async () => {
    const ds = makeDS();
    await ds.update(
      new Settings({
        _id: SETTINGS_ID,
        features: { segmentation: { url: 'http://seg' }, favorites: true },
        sync: [{ url: 'http://peer', username: 'u', password: 'p', name: 'peer', config: {} }],
      })
    );

    expect(await ds.readFeature('segmentation')).toEqual({ url: 'http://seg' });
    expect(await ds.readSyncConfig()).toEqual([
      { url: 'http://peer', username: 'u', password: 'p', name: 'peer', config: {} },
    ]);
  });

  it('should add a language on the JSONB column without duplicating it', async () => {
    const ds = await seedEnglish();
    const settings = await ds.get();
    settings.addLanguage({ key: 'es', label: 'Spanish' });
    settings.addLanguage({ key: 'es', label: 'Spanish' });
    await ds.update(settings);

    expect(await ds.getLanguageKeys()).toEqual(['en', 'es']);
    expect(await ds.getDefaultLanguageKey()).toBe('en');
  });

  it('should flag a language as installing', async () => {
    const ds = await seedEnglish();
    const settings = await ds.get();
    settings.addLanguage({ key: 'es', label: 'Spanish' });
    settings.setLanguageInstalling('es', true);
    await ds.update(settings);

    const spanish = (await ds.get()).languages?.find(language => language.key === 'es');
    expect(spanish?.installing).toBe(true);
  });

  it('should delete a language from the JSONB column', async () => {
    const ds = await seedEnglish();
    const settings = await ds.get();
    settings.addLanguage({ key: 'es', label: 'Spanish' });
    await ds.update(settings);

    const next = await ds.get();
    next.deleteLanguage('es');
    await ds.update(next);

    expect(await ds.getLanguageKeys()).toEqual(['en']);
  });

  it('should throw when no default language is set', async () => {
    const ds = makeDS();
    await ds.update(
      new Settings({
        _id: SETTINGS_ID,
        languages: [{ key: 'en', label: 'English' }],
      })
    );

    await expect(ds.getDefaultLanguageKey()).rejects.toThrow(DefaultLanguageMissingError);
  });

  describe('version', () => {
    const storedRow = async () => {
      const { rows } = await testingEnvironment.pg.pool!.query(
        'SELECT site_name, version, extras FROM settings WHERE tenant_id = $1',
        [TENANT_ID]
      );
      return rows[0];
    };

    const rename = async (ds: PostgresSettingsDataSource, name: string, expected?: number) => {
      const current = await ds.get();
      current.apply({ site_name: name }, () => 'unused');
      current.expectVersion(expected);
      return ds.update(current);
    };

    it('should store 1 when it creates the singleton, and increment on every write', async () => {
      const ds = await seedNamedCollection();
      expect(await storedRow()).toMatchObject({ version: 1 });

      await renameSite(ds);
      expect(await storedRow()).toMatchObject({ site_name: 'Renamed', version: 2 });
    });

    it('should keep the version in its own column, never in extras', async () => {
      const ds = await seedNamedCollection();
      await ds.update(new Settings({ site_name: 'Again', version: 40 } as never));

      const row = await storedRow();
      expect(row).toMatchObject({ site_name: 'Again', version: 2 });
      expect(row.extras).not.toHaveProperty('version');
    });

    it('should return the version with the document', async () => {
      const ds = await seedNamedCollection();

      expect((await ds.get()).toState()).toMatchObject({ version: 1 });
    });

    it('should take a row stored without a version as version 0', async () => {
      const ds = await seedNamedCollection();
      await testingEnvironment.pg.pool!.query('UPDATE settings SET version = NULL');

      await rename(ds, 'Renamed', 0);

      expect(await storedRow()).toMatchObject({ site_name: 'Renamed', version: 1 });
    });

    it('should write when the expected version is the stored one', async () => {
      const ds = await seedNamedCollection();

      await rename(ds, 'Renamed', 1);

      expect(await storedRow()).toMatchObject({ site_name: 'Renamed', version: 2 });
    });

    it('should refuse a stale expected version and leave the row as it was', async () => {
      const ds = await seedNamedCollection();
      await renameSite(ds);

      await expect(rename(ds, 'Stale', 1)).rejects.toEqual(new SettingsVersionConflict(1));
      expect(await storedRow()).toMatchObject({ site_name: 'Renamed', version: 2 });
    });
  });

  it('should isolate tenants via RLS', async () => {
    const tenantA = makeDS('tenant-a');
    const tenantB = makeDS('tenant-b');
    const idA = new ObjectId().toHexString();

    await tenantA.update(new Settings({ _id: idA, site_name: 'Only A' }));

    expect((await tenantA.get()).site_name).toBe('Only A');
    expect(await tenantB.find()).toBeNull();
  });
});
