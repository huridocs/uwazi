import { PredefinedUITranslations } from '#api/core/application/contracts/PredefinedUITranslations.js';
import {
  LanguageNotInstalled,
  PredefinedTranslationKeyNotFound,
} from '#api/core/domain/translation/errors.js';
import { SystemUITranslationDefaultQueryServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationDefaultQueryServiceFactory.js';
import { SystemUITranslationsServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationsServiceFactory.js';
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
  en: { Search: 'Search', Filters: 'Filters' },
  es: { Search: 'Buscar', Filters: 'Filtros' },
  fr: { Search: 'Rechercher', Filters: 'Filtres' },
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
    createTranslationDBO('Filters', 'My filters', 'en'),
    createTranslationDBO('Search', 'Encontrar', 'es'),
    createTranslationDBO('Filters', 'Mis filtros', 'es'),
    createTranslationDBO('Search', '搜索', 'zh'),
  ],
};

describe('SystemUITranslationDefaultQueryService', () => {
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

    const getDefault = async (locale: LanguageISO6391, key: string) =>
      withContext(async () =>
        SystemUITranslationDefaultQueryServiceFactory.default({
          systemUITranslations: SystemUITranslationsServiceFactory.default({
            predefinedTranslations,
          }),
        }).execute({ locale, key })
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

    it('should return the shipped CSV value without writing the database', async () => {
      const before = await storedValues();
      const result = await getDefault('es', 'Search');

      expect(result).toEqual({ locale: 'es', key: 'Search', value: 'Buscar' });
      expect(await storedValues()).toEqual(before);
    });

    it('should return the requested locale CSV value, not the English fallback', async () => {
      const spanish = await getDefault('es', 'Search');
      const english = await getDefault('en', 'Search');

      expect(english).toEqual({ locale: 'en', key: 'Search', value: 'Search' });
      expect(spanish).toEqual({ locale: 'es', key: 'Search', value: 'Buscar' });
      expect(spanish.value).not.toBe(english.value);
    });

    it('should reject a language that is not installed', async () => {
      await expect(getDefault('fr', 'Search')).rejects.toBeInstanceOf(LanguageNotInstalled);
    });

    it('should reject a language without predefined translations', async () => {
      await expect(getDefault('zh', 'Search')).rejects.toBeInstanceOf(UITranslationNotAvailable);
    });

    it('should reject a key that is not predefined', async () => {
      await expect(getDefault('es', 'Unknown')).rejects.toBeInstanceOf(
        PredefinedTranslationKeyNotFound
      );
    });
  });
});
