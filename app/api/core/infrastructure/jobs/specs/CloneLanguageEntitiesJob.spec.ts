/* eslint-disable max-statements */
import { EntityNotFoundError } from '#api/core/domain/entity/errors.js';
import { ObjectId } from 'mongodb';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { DBFixture } from '#api/utils/testing_db.js';
import { tenants } from '#api/tenants/index.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { SyncDispatcherForTests } from '#api/core/libs/queue/infrastructure/SyncDispatcherForTests.js';
import { CloneLanguageEntitiesJobFactory } from '#api/core/infrastructure/factories/CloneLanguageEntitiesJobFactory.js';
import { EntityPreviewBatchHandler } from '../EntityPreviewBatchHandler.js';
import { search } from '#api/search/index.js';
import { WebSockets } from '#api/core/application/contracts/WebSockets.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { Settings } from '#api/core/domain/settings/Settings.js';

const f = getFixturesFactory();

const fixtures: DBFixture = {
  settings: [
    {
      languages: [
        { default: true, key: 'en', label: 'English' },
        { key: 'es', label: 'Spanish' },
        { key: 'ja', label: 'Japanese', installing: true },
        { key: 'zh', label: 'Chinese', installing: true },
      ],
    },
  ],
  templates: [f.template('template1')],
  entities: [
    ...f.entityInMultipleLanguages(['en'], 'entity1', 'template1'),
    ...f.entityInMultipleLanguages(['en'], 'entity2', 'template1'),
  ],
  files: [
    // a ready PDF document for Spanish — language uses ISO 639-1 ('es'); the fixture factory
    // converts it to ISO 639-3 ('spa'), matching what CloneLanguageEntitiesJob queries
    f.file('doc1-es', {
      type: 'document',
      status: 'ready',
      entity: 'entity1',
      language: 'es',
      mimetype: 'application/pdf',
    }),
  ],
};

const createSettingsDSMock = () => {
  const settings = new Settings({
    languages: [
      { key: 'en', label: 'English', default: true },
      { key: 'ja', label: 'Japanese', installing: true },
      { key: 'zh', label: 'Chinese', installing: true },
    ],
  });
  jest.spyOn(settings, 'setLanguageInstalling');
  return {
    settings,
    ds: {
      get: jest.fn().mockResolvedValue(settings),
      update: jest.fn().mockImplementation(async value => value),
    } as jest.Mocked<Pick<SettingsDataSource, 'get' | 'update'>>,
  };
};

const heartbeat = jest.fn();

const createSUT = (
  mockWebSockets: jest.Mocked<WebSockets>,
  innerDispatcher: SyncDispatcherForTests = new SyncDispatcherForTests({}),
  mockSettingsDS?: jest.Mocked<Pick<SettingsDataSource, 'get' | 'update'>>
) =>
  testingEnvironment.runWithContext(() =>
    CloneLanguageEntitiesJobFactory.default({
      jobsDispatcher: innerDispatcher,
      webSockets: mockWebSockets,
      ...(mockSettingsDS ? { settingsDS: mockSettingsDS as any } : {}),
    })
  );

const dispatch = async (job: ReturnType<typeof createSUT>, pairs: { from: string; to: string }[]) =>
  job.handleDispatch(heartbeat, { pairs } as any, {
    namespace: tenants.current().name,
    maxRetries: 3,
    retryCount: 0,
  });

describe('CloneLanguageEntitiesJob', () => {
  let mockWebSockets: jest.Mocked<WebSockets>;

  beforeEach(async () => {
    mockWebSockets = {
      emitToTenant: jest.fn(),
      emitToTenantAdmins: jest.fn(),
      emitToTenantAdminsAndEditors: jest.fn(),
      emitToSession: jest.fn(),
    };
    heartbeat.mockClear();
    jest.spyOn(search, 'indexEntities').mockResolvedValue(undefined as any);
    await testingEnvironment.setUp(fixtures);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe('when cloning entities for a language pair', () => {
    it('should create entity documents for the target language', async () => {
      await dispatch(createSUT(mockWebSockets), [{ from: 'en', to: 'ja' }]);

      const cloned = await testingEnvironment.db
        .getCollection('entities')!
        .find({ language: 'ja' })
        .toArray();

      expect(cloned).toHaveLength(2);
    });

    it('should index entities in elasticsearch for the target language', async () => {
      await dispatch(createSUT(mockWebSockets), [{ from: 'en', to: 'ja' }]);

      expect(search.indexEntities).toHaveBeenCalledWith({ language: 'ja' });
    });

    it('should call heartbeat once after cloning', async () => {
      await dispatch(createSUT(mockWebSockets), [{ from: 'en', to: 'ja' }]);

      expect(heartbeat).toHaveBeenCalledTimes(1);
    });
  });

  describe.each([
    { name: 'Mongo', postgresCore: false },
    { name: 'Postgres', postgresCore: true },
  ])('when an entity already has a row for the target language ($name)', ({ postgresCore }) => {
    const existingTranslationFixtures: DBFixture = {
      ...fixtures,
      entities: [
        ...f.entityInMultipleLanguages(
          ['en', 'ja'],
          'entity1',
          'template1',
          {},
          {},
          {
            ja: { title: 'entity1 already in japanese' },
          }
        ),
        ...f.entityInMultipleLanguages(['en'], 'entity2', 'template1'),
      ],
    };

    beforeEach(async () => {
      await testingEnvironment.setUp(existingTranslationFixtures, { postgres: true });
      testingTenants.changeCurrentTenant({ featureFlags: { postgresCore } });
    });

    it('should keep the existing row and clone the remaining entities', async () => {
      await dispatch(createSUT(mockWebSockets), [{ from: 'en', to: 'ja' }]);

      const japanese = (await testingEnvironment.db.getAllFrom('entities'))
        .filter(entity => entity.language === 'ja')
        .map(entity => ({ sharedId: entity.sharedId, title: entity.title }))
        .sort((a, b) => a.sharedId.localeCompare(b.sharedId));

      expect(japanese).toEqual([
        { sharedId: 'entity1', title: 'entity1 already in japanese' },
        { sharedId: 'entity2', title: 'entity2' },
      ]);
    });
  });

  describe('when cloning multiple language pairs', () => {
    it('should clone and index entities for each pair', async () => {
      await dispatch(createSUT(mockWebSockets), [
        { from: 'en', to: 'ja' },
        { from: 'en', to: 'zh' },
      ]);

      const jaEntities = await testingEnvironment.db
        .getCollection('entities')!
        .find({ language: 'ja' })
        .toArray();
      const zhEntities = await testingEnvironment.db
        .getCollection('entities')!
        .find({ language: 'zh' })
        .toArray();

      expect(jaEntities).toHaveLength(2);
      expect(zhEntities).toHaveLength(2);
      expect(search.indexEntities).toHaveBeenCalledWith({ language: 'ja' });
      expect(search.indexEntities).toHaveBeenCalledWith({ language: 'zh' });
    });

    it('should call heartbeat once per language pair', async () => {
      await dispatch(createSUT(mockWebSockets), [
        { from: 'en', to: 'ja' },
        { from: 'en', to: 'zh' },
      ]);

      expect(heartbeat).toHaveBeenCalledTimes(2);
    });
  });

  describe('when ready PDF files exist for the target language', () => {
    it('should dispatch EntityPreviewBatchHandler with the matching entity sharedIds', async () => {
      const previewHandlerSpy = jest.fn().mockResolvedValue(undefined);
      const innerDispatcher = new SyncDispatcherForTests({
        [EntityPreviewBatchHandler.name]: async () =>
          ({ handleDispatch: previewHandlerSpy }) as any,
      });

      await dispatch(createSUT(mockWebSockets, innerDispatcher), [{ from: 'en', to: 'es' }]);

      expect(previewHandlerSpy).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({
          languageKey: 'es',
          sharedIds: expect.arrayContaining(['entity1']),
        }),
        expect.anything()
      );
    });
  });

  describe('when no ready PDF files exist for the target language', () => {
    it('should not dispatch EntityPreviewBatchHandler', async () => {
      const previewHandlerSpy = jest.fn().mockResolvedValue(undefined);
      const innerDispatcher = new SyncDispatcherForTests({
        [EntityPreviewBatchHandler.name]: async () =>
          ({ handleDispatch: previewHandlerSpy }) as any,
      });

      // 'ja' has no files in fixtures
      await dispatch(createSUT(mockWebSockets, innerDispatcher), [{ from: 'en', to: 'ja' }]);

      expect(previewHandlerSpy).not.toHaveBeenCalled();
    });
  });

  describe('when jobInfo is provided', () => {
    it('should emit translationsInstallDone to the tenant', async () => {
      await dispatch(createSUT(mockWebSockets), [{ from: 'en', to: 'ja' }]);

      expect(mockWebSockets.emitToTenant).toHaveBeenCalledWith(
        tenants.current().name,
        'translationsInstallDone'
      );
    });

    it('should emit translationsInstallDone only once regardless of how many pairs are processed', async () => {
      await dispatch(createSUT(mockWebSockets), [
        { from: 'en', to: 'ja' },
        { from: 'en', to: 'zh' },
      ]);

      expect(mockWebSockets.emitToTenant).toHaveBeenCalledTimes(1);
    });
  });

  describe('when jobInfo is not provided', () => {
    it('should not emit translationsInstallDone', async () => {
      const job = createSUT(mockWebSockets);
      await job.handleDispatch(
        heartbeat,
        { pairs: [{ from: 'en', to: 'ja' }], userId: new ObjectId().toString() } as any,
        undefined
      );

      expect(mockWebSockets.emitToTenant).not.toHaveBeenCalled();
    });
  });

  describe('installing flag management', () => {
    it('should clear installing flag for each target language on success', async () => {
      const { settings, ds } = createSettingsDSMock();

      await dispatch(createSUT(mockWebSockets, new SyncDispatcherForTests({}), ds), [
        { from: 'en', to: 'ja' },
        { from: 'en', to: 'zh' },
      ]);

      expect(settings.setLanguageInstalling).toHaveBeenCalledWith('ja', false);
      expect(settings.setLanguageInstalling).toHaveBeenCalledWith('zh', false);
      expect(ds.update).toHaveBeenCalledWith(settings);
    });

    it('should clear installing flag on final retry failure', async () => {
      const { settings, ds } = createSettingsDSMock();
      jest.spyOn(search, 'indexEntities').mockRejectedValue(new Error('index failed'));

      const job = createSUT(mockWebSockets, new SyncDispatcherForTests({}), ds);
      await expect(
        job.handleDispatch(heartbeat, { pairs: [{ from: 'en', to: 'ja' }] } as any, {
          namespace: tenants.current().name,
          retryCount: 3,
          maxRetries: 3,
        })
      ).rejects.toThrow('index failed');

      expect(settings.setLanguageInstalling).toHaveBeenCalledWith('ja', false);
    });

    it('should clear installing flag on the first attempt when the failure is permanent', async () => {
      const { settings, ds } = createSettingsDSMock();
      jest.spyOn(search, 'indexEntities').mockRejectedValue(new EntityNotFoundError('entity'));

      const job = createSUT(mockWebSockets, new SyncDispatcherForTests({}), ds);
      await expect(
        job.handleDispatch(heartbeat, { pairs: [{ from: 'en', to: 'ja' }] } as any, {
          namespace: tenants.current().name,
          retryCount: 0,
          maxRetries: 3,
        })
      ).rejects.toBeInstanceOf(EntityNotFoundError);

      expect(settings.setLanguageInstalling).toHaveBeenCalledWith('ja', false);
    });

    it('should NOT clear installing flag on non-final retry failure', async () => {
      const { settings, ds } = createSettingsDSMock();
      jest.spyOn(search, 'indexEntities').mockRejectedValue(new Error('index failed'));

      const job = createSUT(mockWebSockets, new SyncDispatcherForTests({}), ds);
      await expect(
        job.handleDispatch(heartbeat, { pairs: [{ from: 'en', to: 'ja' }] } as any, {
          namespace: tenants.current().name,
          retryCount: 1,
          maxRetries: 3,
        })
      ).rejects.toThrow('index failed');

      expect(settings.setLanguageInstalling).not.toHaveBeenCalled();
    });
  });
});
