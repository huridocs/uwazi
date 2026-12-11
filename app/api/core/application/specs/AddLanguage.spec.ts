/* eslint-disable max-statements, max-lines */
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { DBFixture } from '#api/utils/testing_db.js';
import { TranslationDBO } from '#api/core/infrastructure/mongodb/translation/schemas/TranslationDBO.js';
import { AddLanguageUseCase } from '#api/core/application/AddLanguage.js';
import { AddLanguageUseCaseFactory } from '#api/core/infrastructure/factories/AddLanguageUseCaseFactory.js';
import { SettingsChangedEvent } from '#api/core/domain/settings/events/SettingsChangedEvent.js';
import { LanguageAddedEvent } from '#api/core/domain/language/events/LanguageAddedEvent.js';
import { EventEmitterFactory } from '#api/core/libs/eventEmitter/EventEmitterFactory.js';
import { search } from '#api/search/index.js';
import { Dispatcher } from '#api/core/application/contracts/Dispatcher.js';
import { PredefinedUITranslations } from '#api/core/application/contracts/PredefinedUITranslations.js';
import { DispatcherFactory } from '#api/core/infrastructure/factories/DispatcherFactory.js';
import { SystemUITranslationsServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationsServiceFactory.js';
import { TranslationsDataSourceFactory } from '#api/core/infrastructure/factories/TranslationsDataSourceFactory.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { SettingsQueryServiceFactory } from '#api/core/infrastructure/factories/SettingsQueryServiceFactory.js';
import { TransactionManagerFactory } from '#api/core/infrastructure/factories/TransactionManagerFactory.js';
import { CloneLanguageEntitiesJob } from '#api/core/infrastructure/jobs/CloneLanguageEntitiesJob.js';
import { getConnection } from '#api/core/infrastructure/mongodb/common/getConnectionForCurrentTenant.js';
import {
  clearJobs,
  ensureBroadcastSettingsChangedRegistered,
  expectSettingsChangedJob,
} from '../settings/specs/settingsChangedJob.js';

jest.mock('#api/core/infrastructure/services/V1WebSocketsWrapper.js', () => ({
  V1WebSocketsWrapper: jest.fn().mockImplementation(() => ({
    emitToTenant: jest.fn(),
    emitToTenantAdmins: jest.fn(),
    emitToTenantAdminsAndEditors: jest.fn(),
    emitToSession: jest.fn(),
  })),
}));

const f = getFixturesFactory();
const createTranslationDBO = f.v2.database.translationDBO;

const systemContext = {
  id: 'System',
  type: 'Uwazi UI' as const,
  label: 'User Interface',
};

const fixtures: DBFixture = {
  settings: [
    {
      languages: [{ default: true, key: 'en', label: 'English' }],
    },
  ],
  translationsV2: [
    createTranslationDBO('Search', 'Search', 'en', systemContext),
    createTranslationDBO('Filters', 'Filters', 'en', systemContext),
  ] as TranslationDBO[],
};

const cloneLanguageEntitiesSpy = jest.fn().mockResolvedValue(undefined);
const mockDispatcher = {
  cloneLanguageEntities: cloneLanguageEntitiesSpy,
} as unknown as Dispatcher;

const spanishCsv = { Search: 'Buscar', Filters: 'Filtros' };
const getPredefinedValuesSpy = jest.fn();
const predefinedTranslations: PredefinedUITranslations = {
  getAvailableLanguages: async () => ['es'],
  getValues: getPredefinedValuesSpy,
};
const createSystemUITranslations = () =>
  SystemUITranslationsServiceFactory.default({ predefinedTranslations });

const testConfigs = [
  { name: 'Mongo', postgresCore: false },
  { name: 'Postgres', postgresCore: true },
];

describe('AddLanguage use case', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(testConfigs)('$name', ({ postgresCore }) => {
    const withFlag = <T>(fn: () => T) =>
      testingEnvironment.runWithContext(
        fn,
        postgresCore
          ? {
              tenant: {
                ...testingTenants.current(),
                featureFlags: { postgresCore: true },
              },
            }
          : undefined
      );

    const readLanguages = async () =>
      withFlag(async () => (await SettingsDataSourceFactory.default().get()).languages ?? []);

    const createSut = (overrides?: Partial<ConstructorParameters<typeof AddLanguageUseCase>[0]>) =>
      withFlag(() =>
        AddLanguageUseCaseFactory.default({
          dispatcher: mockDispatcher,
          systemUITranslations: createSystemUITranslations(),
          ...overrides,
        })
      );

    beforeEach(async () => {
      cloneLanguageEntitiesSpy.mockClear();
      getPredefinedValuesSpy.mockReset().mockResolvedValue(spanishCsv);
      jest.spyOn(search, 'indexEntities').mockResolvedValue(undefined as any);
      await testingEnvironment.setUp(fixtures, {
        postgres: true,
      });
      if (postgresCore) {
        testingTenants.changeCurrentTenant({
          ...testingTenants.current(),
          featureFlags: { postgresCore: true },
        });
      }
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    describe('when adding multiple languages', () => {
      it('should persist all new languages in settings and mark them as installing', async () => {
        await createSut().execute({
          languages: [
            { key: 'es', label: 'Spanish' },
            { key: 'zh', label: 'Chinese' },
          ],
        });

        const languages = await readLanguages();
        expect(languages).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ key: 'en', label: 'English', default: true }),
            expect.objectContaining({ key: 'es', label: 'Spanish', installing: true }),
            expect.objectContaining({ key: 'zh', label: 'Chinese', installing: true }),
          ])
        );
      });

      it('should persist tenant language fields and not catalog fields', async () => {
        await createSut().execute({
          languages: [
            {
              key: 'es',
              label: 'Spanish',
              ISO639_3: 'spa',
              ISO639_1: 'es',
              localized_label: 'Español',
              elastic: 'spanish',
              translationAvailable: true,
            },
          ],
        });

        const [spanish] = (await readLanguages()).filter(language => language.key === 'es');
        expect(spanish).toEqual({ key: 'es', label: 'Spanish', installing: true });
      });

      it('should present catalog language fields on GET without storing them', async () => {
        await createSut().execute({ languages: [{ key: 'es', label: 'Spanish' }] });

        const settings = await withFlag(async () => SettingsQueryServiceFactory.default().get());
        expect(settings.languages?.find(language => language.key === 'es')).toEqual(
          expect.objectContaining({
            key: 'es',
            label: 'Spanish',
            ISO639_3: 'spa',
            localized_label: 'Español',
            installing: true,
          })
        );
      });

      it('should clone translations from the default language for each new language', async () => {
        await createSut().execute({
          languages: [
            { key: 'es', label: 'Spanish' },
            { key: 'zh', label: 'Chinese' },
          ],
        });

        const esCount = (
          await withFlag(async () =>
            TranslationsDataSourceFactory.default({
              transactionManager: TransactionManagerFactory.default(),
            }).getByLanguage('es')
          )
        ).length;
        const zhCount = (
          await withFlag(async () =>
            TranslationsDataSourceFactory.default({
              transactionManager: TransactionManagerFactory.default(),
            }).getByLanguage('zh')
          )
        ).length;

        expect(esCount).toBe(2);
        expect(zhCount).toBe(2);
      });

      const systemValuesFor = async (locale: string) => {
        const rows = await testingEnvironment.db.getAllFrom('translationsV2');
        return Object.fromEntries(
          rows
            .filter(row => row.language === locale && row.context?.id === 'System')
            .map(row => [row.key, row.value])
        );
      };

      it('should apply the predefined translations, keeping the cloned ones for languages without them', async () => {
        await createSut().execute({
          languages: [
            { key: 'es', label: 'Spanish' },
            { key: 'zh', label: 'Chinese' },
          ],
        });

        expect(await systemValuesFor('es')).toEqual(spanishCsv);
        expect(await systemValuesFor('zh')).toEqual({ Search: 'Search', Filters: 'Filters' });
      });

      it('should add predefined keys missing in the default language to every language', async () => {
        getPredefinedValuesSpy.mockResolvedValue({ ...spanishCsv, New: 'Nuevo' });

        await createSut().execute({ languages: [{ key: 'es', label: 'Spanish' }] });

        expect(await systemValuesFor('es')).toEqual({ ...spanishCsv, New: 'Nuevo' });
        expect(await systemValuesFor('en')).toEqual({
          Search: 'Search',
          Filters: 'Filters',
          New: 'New',
        });
      });

      it('should apply predefined translations after the transaction commits', async () => {
        const callOrder: string[] = [];
        const trackingDispatcher = {
          cloneLanguageEntities: jest.fn().mockImplementation(async () => {
            callOrder.push('cloneLanguageEntities dispatched');
          }),
        } as unknown as Dispatcher;
        let installedWhenApplying: string[] = [];
        getPredefinedValuesSpy.mockImplementation(async () => {
          callOrder.push('predefined translations read');
          installedWhenApplying = (await readLanguages()).map(language => language.key);
          return spanishCsv;
        });

        await createSut({ dispatcher: trackingDispatcher }).execute({
          languages: [{ key: 'es', label: 'Spanish' }],
        });

        expect(callOrder).toEqual([
          'cloneLanguageEntities dispatched',
          'predefined translations read',
        ]);
        expect(installedWhenApplying).toEqual(['en', 'es']);
      });

      it('should dispatch CloneLanguageEntities job with all new-language pairs', async () => {
        await createSut().execute({
          languages: [
            { key: 'es', label: 'Spanish' },
            { key: 'zh', label: 'Chinese' },
          ],
        });

        expect(cloneLanguageEntitiesSpy).toHaveBeenCalledWith({
          pairs: [
            { from: 'en', to: 'es' },
            { from: 'en', to: 'zh' },
          ],
        });
      });

      it('should enqueue CloneLanguageEntitiesJob on the postgresCore-selected queue', async () => {
        await clearJobs(getConnection());
        await withFlag(async () =>
          AddLanguageUseCaseFactory.default({
            dispatcher: DispatcherFactory.default(),
            systemUITranslations: createSystemUITranslations(),
          }).execute({
            languages: [{ key: 'es', label: 'Spanish' }],
          })
        );

        const jobs = await testingEnvironment.jobs.getAll({
          postgresCore,
          mongoDb: getConnection(),
        });
        expect(jobs).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              name: CloneLanguageEntitiesJob.name,
              params: expect.objectContaining({
                pairs: [{ from: 'en', to: 'es' }],
              }),
            }),
          ])
        );
      });

      it('should enqueue BroadcastSettingsChanged when languages are added', async () => {
        await clearJobs();
        ensureBroadcastSettingsChangedRegistered();
        await withFlag(async () => {
          await AddLanguageUseCaseFactory.default({
            dispatcher: mockDispatcher,
            systemUITranslations: createSystemUITranslations(),
            eventEmitter: EventEmitterFactory.default(),
          }).execute({ languages: [{ key: 'es', label: 'Spanish' }] });
        });
        await expectSettingsChangedJob({ postgresCore });
      });

      it('should emit a LanguageAddedEvent for each new language', async () => {
        const emitSpy = jest.fn().mockResolvedValue(undefined);
        await createSut({ eventEmitter: { emit: emitSpy } }).execute({
          languages: [
            { key: 'es', label: 'Spanish' },
            { key: 'zh', label: 'Chinese' },
          ],
        });

        const languageAddedCalls = emitSpy.mock.calls.filter(
          ([event]) => event instanceof LanguageAddedEvent
        );
        expect(languageAddedCalls).toHaveLength(2);
        expect(languageAddedCalls[0][0].payload).toMatchObject({
          language: 'es',
          defaultLanguage: 'en',
        });
        expect(languageAddedCalls[1][0].payload).toMatchObject({
          language: 'zh',
          defaultLanguage: 'en',
        });
      });

      it('should name languages as the settings that changed', async () => {
        const emitSpy = jest.fn().mockResolvedValue(undefined);
        await createSut({ eventEmitter: { emit: emitSpy } }).execute({
          languages: [{ key: 'es', label: 'Spanish' }],
        });

        const settingsChanged = emitSpy.mock.calls.filter(
          ([event]) => event instanceof SettingsChangedEvent
        );
        expect(settingsChanged).toHaveLength(1);
        expect(settingsChanged[0][0].payload).toEqual({ changes: { keys: ['languages'] } });
      });

      it('should skip already-installed languages and only process new ones', async () => {
        const emitSpy = jest.fn().mockResolvedValue(undefined);
        // 'en' is already installed; only 'es' is new
        await createSut({ eventEmitter: { emit: emitSpy } }).execute({
          languages: [
            { key: 'en', label: 'English' }, // already installed
            { key: 'es', label: 'Spanish' }, // new
          ],
        });

        // Only one event for the new language
        const languageAddedCalls = emitSpy.mock.calls.filter(
          ([event]) => event instanceof LanguageAddedEvent
        );
        expect(languageAddedCalls).toHaveLength(1);
        expect(languageAddedCalls[0][0].payload).toMatchObject({ language: 'es' });

        // Job dispatched only for the new language
        expect(cloneLanguageEntitiesSpy).toHaveBeenCalledWith({
          pairs: [{ from: 'en', to: 'es' }],
        });

        // predefined translations read only for the new language
        expect(getPredefinedValuesSpy).toHaveBeenCalledTimes(1);
        expect(getPredefinedValuesSpy).toHaveBeenCalledWith('es');

        // 'en' entry in settings unchanged (no duplicate)
        const enEntries = (await readLanguages()).filter(language => language.key === 'en');
        expect(enEntries).toHaveLength(1);
      });

      it('should do nothing when all requested languages are already installed', async () => {
        const emitSpy = jest.fn().mockResolvedValue(undefined);
        await createSut({ eventEmitter: { emit: emitSpy } }).execute({
          languages: [{ key: 'en', label: 'English' }],
        });

        expect(emitSpy).not.toHaveBeenCalled();
        expect(cloneLanguageEntitiesSpy).not.toHaveBeenCalled();
        expect(getPredefinedValuesSpy).not.toHaveBeenCalled();
      });

      it('should return only the newly added languages, not already-installed ones', async () => {
        const result = await createSut().execute({
          languages: [
            { key: 'en', label: 'English' }, // already installed
            { key: 'es', label: 'Spanish' }, // new
            { key: 'zh', label: 'Chinese' }, // new
          ],
        });

        expect(result).toHaveLength(2);
        expect(result).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ key: 'es' }),
            expect.objectContaining({ key: 'zh' }),
          ])
        );
      });

      it('should return an empty array when all requested languages are already installed', async () => {
        const result = await createSut().execute({
          languages: [{ key: 'en', label: 'English' }],
        });

        expect(result).toEqual([]);
      });

      it('should roll back settings when cloneForLanguage fails', async () => {
        await withFlag(async () => {
          const translationsDS = TranslationsDataSourceFactory.default();
          const originalClone = translationsDS.cloneForLanguage.bind(translationsDS);
          jest.spyOn(translationsDS, 'cloneForLanguage').mockImplementation(async (from, to) => {
            await originalClone(from, to);
            throw new Error('clone failed');
          });

          await expect(
            AddLanguageUseCaseFactory.default({
              dispatcher: mockDispatcher,
              systemUITranslations: createSystemUITranslations(),
              translationsDS,
            }).execute({ languages: [{ key: 'es', label: 'Spanish' }] })
          ).rejects.toThrow('clone failed');
        });

        const languages = await readLanguages();
        expect(languages).toEqual([
          expect.objectContaining({ key: 'en', label: 'English', default: true }),
        ]);

        const esCount = (
          await withFlag(async () => TranslationsDataSourceFactory.default().getByLanguage('es'))
        ).length;
        expect(esCount).toBe(0);
      });

      it('should deduplicate input languages with the same key', async () => {
        const emitSpy = jest.fn().mockResolvedValue(undefined);
        await createSut({ eventEmitter: { emit: emitSpy } }).execute({
          languages: [
            { key: 'es', label: 'Spanish' },
            { key: 'es', label: 'Spanish' },
          ],
        });

        // Event emitted only once
        const languageAddedCalls = emitSpy.mock.calls.filter(
          ([event]) => event instanceof LanguageAddedEvent
        );
        expect(languageAddedCalls).toHaveLength(1);

        // Job dispatched with a single pair
        expect(cloneLanguageEntitiesSpy).toHaveBeenCalledWith({
          pairs: [{ from: 'en', to: 'es' }],
        });

        // predefined translations read once
        expect(getPredefinedValuesSpy).toHaveBeenCalledTimes(1);
        expect(getPredefinedValuesSpy).toHaveBeenCalledWith('es');

        // Only one 'es' entry in settings
        const esEntries = (await readLanguages()).filter(language => language.key === 'es');
        expect(esEntries).toHaveLength(1);
      });
    });
  });
});
