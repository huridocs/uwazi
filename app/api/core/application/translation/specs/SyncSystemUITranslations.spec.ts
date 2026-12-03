import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import db, { DBFixture } from '#api/utils/testing_db.js';

import { TranslationsQueryServiceFactory } from '#api/core/infrastructure/factories/TranslationsQueryServiceFactory.js';
import { SyncSystemUITranslationsFactory } from '#api/core/infrastructure/factories/SyncSystemUITranslationsFactory.js';
import { PredefinedUITranslations } from '#api/core/application/translation/PredefinedUITranslations.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';

const createTranslationDBO = getFixturesFactory().v2.database.translationDBO;

const testConfigs = [
  { name: 'Mongo', postgresCore: false },
  { name: 'Postgres', postgresCore: true },
];

const fakePredefinedTranslations: PredefinedUITranslations = {
  async getAvailableLanguages(): Promise<LanguageISO6391[]> {
    return ['en', 'es'];
  },
  async getValues(language: LanguageISO6391): Promise<Record<string, string>> {
    if (language === 'es') {
      return { Untranslated: 'Traducido ES', NewKey: 'Nuevo ES' };
    }
    return { Untranslated: 'Translated EN', NewKey: 'New EN value' };
  },
};

const fixtures: DBFixture = {
  translationsV2: [
    // English: untranslated placeholder (must be updated), custom value (kept), legacy key (kept).
    createTranslationDBO('Untranslated', 'Untranslated', 'en'),
    createTranslationDBO('Custom', 'My custom EN', 'en'),
    createTranslationDBO('Legacy', 'Legacy', 'en'),
    // Spanish: untranslated placeholder (must be updated), custom value (kept).
    createTranslationDBO('Untranslated', 'Untranslated', 'es'),
    createTranslationDBO('Custom', 'Mi traducción ES', 'es'),
  ],
  settings: [
    {
      _id: db.id(),
      languages: [
        { key: 'en', label: 'English', default: true },
        { key: 'es', label: 'Spanish' },
        { key: 'fr', label: 'French' },
      ],
    },
  ],
};

describe('SyncSystemUITranslations', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures, {
      postgres: true,
      postgresMirror: ['translationsV2', 'settings'],
    });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(testConfigs)('$name', ({ postgresCore }) => {
    const withContext = <T>(fn: () => T) =>
      testingEnvironment.runWithContext(
        fn,
        postgresCore
          ? { tenant: { ...testingTenants.current(), featureFlags: { postgresCore: true } } }
          : undefined
      );

    const systemValuesFor = async (locale: string) =>
      withContext(async () => {
        const result = await TranslationsQueryServiceFactory.default().getLegacy({
          locale: locale as LanguageISO6391,
          context: 'System',
        });
        return result[0]?.contexts?.find(c => c.id === 'System')?.values ?? {};
      });

    beforeEach(async () => {
      await testingEnvironment.setFixtures(fixtures);
      if (postgresCore) {
        testingTenants.changeCurrentTenant({
          ...testingTenants.current(),
          featureFlags: { postgresCore: true },
        });
      }
    });

    it('should insert missing keys, update only untranslated rows and never delete keys', async () => {
      await withContext(async () => {
        await SyncSystemUITranslationsFactory.default({
          predefinedTranslations: fakePredefinedTranslations,
        }).execute();
      });

      expect(await systemValuesFor('en')).toEqual({
        Untranslated: 'Translated EN',
        Custom: 'My custom EN',
        Legacy: 'Legacy',
        NewKey: 'New EN value',
      });

      expect(await systemValuesFor('es')).toEqual({
        Untranslated: 'Traducido ES',
        Custom: 'Mi traducción ES',
        NewKey: 'Nuevo ES',
      });

      // No CSV for French: fall back to the English values, writing every installed language.
      expect(await systemValuesFor('fr')).toEqual({
        Untranslated: 'Translated EN',
        NewKey: 'New EN value',
      });
    });

    it('should be idempotent when run twice', async () => {
      const execute = async () =>
        withContext(async () => {
          await SyncSystemUITranslationsFactory.default({
            predefinedTranslations: fakePredefinedTranslations,
          }).execute();
        });

      await execute();
      await execute();

      expect(await systemValuesFor('en')).toEqual({
        Untranslated: 'Translated EN',
        Custom: 'My custom EN',
        Legacy: 'Legacy',
        NewKey: 'New EN value',
      });
    });
  });
});
