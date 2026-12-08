import { PredefinedUITranslations } from '#api/core/application/contracts/PredefinedUITranslations.js';
import { LanguageNotInstalled } from '#api/core/domain/translation/errors.js';
import { ResetSystemUITranslationsUseCaseFactory } from '#api/core/infrastructure/factories/ResetSystemUITranslationsUseCaseFactory.js';
import { SystemUITranslationsServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationsServiceFactory.js';
import { TranslationsDataSourceFactory } from '#api/core/infrastructure/factories/TranslationsDataSourceFactory.js';
import { UITranslationNotAvailable } from '#api/i18n/defaultTranslations.js';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import db, { DBFixture } from '#api/utils/testing_db.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';

const createTranslationDBO = getFixturesFactory().v2.database.translationDBO;

const testConfigs = [
  { name: 'Mongo', postgresCore: false },
  { name: 'Postgres', postgresCore: true },
];

const csvs: Partial<Record<LanguageISO6391, Record<string, string>>> = {
  en: { Search: 'Search', 'Clear Filters': 'Clear Filters' },
  es: { Search: 'Buscar', 'Clear Filters': 'Limpiar filtros' },
  fr: { Search: 'Rechercher', 'Clear Filters': 'Effacer les filtres' },
};

const predefinedTranslations: PredefinedUITranslations = {
  async getAvailableLanguages() {
    return Object.keys(csvs) as LanguageISO6391[];
  },
  async getValues(language) {
    const values = csvs[language];
    if (!values) {
      throw new UITranslationNotAvailable(language);
    }
    return values;
  },
};

const fixtures: DBFixture = {
  settings: [
    {
      _id: db.id(),
      languages: [
        { key: 'es', label: 'Spanish' },
        { key: 'en', label: 'English', default: true },
        { key: 'zh', label: 'Chinese' },
      ],
    },
  ],
  translationsV2: [
    createTranslationDBO('Search', 'My search', 'en'),
    createTranslationDBO('Search', 'Encontrar', 'es'),
    createTranslationDBO('Search', '搜索', 'zh'),
  ],
};

const initialValues = {
  en: { Search: 'My search' },
  es: { Search: 'Encontrar' },
  zh: { Search: '搜索' },
};

describe('ResetSystemUITranslations', () => {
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

    const storedValues = async () => {
      const rows = await testingEnvironment.db.getAllFrom('translationsV2');
      return rows.reduce<Record<string, Record<string, string>>>(
        (values, row) => ({
          ...values,
          [row.language]: { ...values[row.language], [row.key]: row.value },
        }),
        {}
      );
    };

    const reset = async (locale: LanguageISO6391) =>
      withContext(async () =>
        ResetSystemUITranslationsUseCaseFactory.default({
          systemUITranslations: SystemUITranslationsServiceFactory.default({
            predefinedTranslations,
          }),
        }).execute({ locale })
      );

    beforeEach(async () => {
      await testingEnvironment.setFixtures(fixtures);
      if (postgresCore) {
        testingTenants.changeCurrentTenant({
          ...testingTenants.current(),
          featureFlags: { postgresCore: true },
        });
      }
    });

    it('should reset the language and add its new keys to every installed language', async () => {
      await reset('es');

      expect(await storedValues()).toEqual({
        es: { Search: 'Buscar', 'Clear Filters': 'Limpiar filtros' },
        en: { Search: 'My search', 'Clear Filters': 'Clear Filters' },
        zh: { Search: '搜索', 'Clear Filters': 'Clear Filters' },
      });
    });

    it('should reject a language that is not installed, without writing anything', async () => {
      await expect(reset('fr')).rejects.toBeInstanceOf(LanguageNotInstalled);

      expect(await storedValues()).toEqual(initialValues);
    });

    it('should reject a language without predefined translations, without writing anything', async () => {
      await expect(reset('zh')).rejects.toBeInstanceOf(UITranslationNotAvailable);

      expect(await storedValues()).toEqual(initialValues);
    });

    it('should roll back the reset language when adding keys to another one fails', async () => {
      await withContext(async () => {
        const translationsDS = TranslationsDataSourceFactory.default();
        jest.spyOn(translationsDS, 'insert').mockRejectedValue(new Error('insert failed'));

        await expect(
          ResetSystemUITranslationsUseCaseFactory.default({
            systemUITranslations: SystemUITranslationsServiceFactory.default({
              predefinedTranslations,
              translationsDS,
            }),
          }).execute({ locale: 'es' })
        ).rejects.toThrow('insert failed');
      });

      expect(await storedValues()).toEqual(initialValues);
    });
  });
});
