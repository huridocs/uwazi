import { PredefinedUITranslations } from '#api/core/application/contracts/PredefinedUITranslations.js';
import { PredefinedTranslationKeyNotFound } from '#api/core/domain/translation/errors.js';
import { SystemUITranslationsServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationsServiceFactory.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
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
  en: { Search: 'Search', Filters: 'Filters EN', New: 'New EN', 'Not in French': 'English text' },
  es: {
    Search: 'Buscar',
    Filters: 'Filtros',
    New: 'Nuevo',
    'Not in French': 'Texto',
    'Only in Spanish': 'Solo español',
  },
  fr: { Search: 'Rechercher', Filters: 'Filtres', New: 'Nouveau' },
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

const thesaurusContext = { id: 'thesaurus', type: 'Thesaurus' as const, label: 'Thesaurus' };

const fixtures: DBFixture = {
  settings: [
    {
      _id: db.id(),
      languages: [
        { key: 'en', label: 'English', default: true },
        { key: 'es', label: 'Español' },
        { key: 'fr', label: 'French' },
        { key: 'zh', label: 'Chinese' },
      ],
    },
  ],
  translationsV2: [
    createTranslationDBO('Search', 'My search', 'en'),
    createTranslationDBO('Filters', 'My filters', 'en'),
    createTranslationDBO('Search', 'Encontrar', 'es'),
    createTranslationDBO('Legacy', 'Antiguo', 'es'),
    createTranslationDBO('Search', 'Trouver', 'fr'),
    createTranslationDBO('Search', 'Thesaurus search', 'es', thesaurusContext),
  ],
};

describe('SystemUITranslationsService', () => {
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

    const valuesFor = async (locale: string, contextId = 'System') => {
      const rows = await testingEnvironment.db.getAllFrom('translationsV2');
      return Object.fromEntries(
        rows
          .filter(row => row.language === locale && row.context?.id === contextId)
          .map(row => [row.key, row.value])
      );
    };

    const reset = async (locale: LanguageISO6391) =>
      withContext(async () => {
        const service = SystemUITranslationsServiceFactory.default({ predefinedTranslations });
        const defaults = await service.getDefaults(locale);
        await ExecutionContext.transactionManager.run(async () =>
          service.applyDefaults(locale, defaults)
        );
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

    it('should overwrite the locale with its defaults, adding missing keys and keeping unknown ones', async () => {
      await reset('es');

      expect(await valuesFor('es')).toEqual({ ...csvs.es, Legacy: 'Antiguo' });
    });

    it('should only add missing keys to the other languages', async () => {
      await reset('es');

      expect(await valuesFor('en')).toEqual({
        Search: 'My search',
        Filters: 'My filters',
        New: 'New EN',
        'Not in French': 'English text',
        'Only in Spanish': 'Only in Spanish',
      });
    });

    it('should fall back to the English text, then to the key, for the other languages', async () => {
      await reset('es');

      expect(await valuesFor('fr')).toEqual({
        Search: 'Trouver',
        Filters: 'Filtres',
        New: 'Nouveau',
        'Not in French': 'English text',
        'Only in Spanish': 'Only in Spanish',
      });
      expect(await valuesFor('zh')).toEqual({ ...csvs.en, 'Only in Spanish': 'Only in Spanish' });
    });

    it('should not touch other contexts', async () => {
      await reset('es');

      expect(await valuesFor('es', 'thesaurus')).toEqual({ Search: 'Thesaurus search' });
    });

    it('should reject a locale without defaults', async () => {
      await expect(reset('zh')).rejects.toBeInstanceOf(UITranslationNotAvailable);
    });

    it('should tell whether a locale has defaults', async () => {
      await withContext(async () => {
        const service = SystemUITranslationsServiceFactory.default({ predefinedTranslations });

        expect(await service.hasDefaults('es')).toBe(true);
        expect(await service.hasDefaults('zh')).toBe(false);
      });
    });

    it('should require a running transaction to apply the defaults', async () => {
      await withContext(async () => {
        const service = SystemUITranslationsServiceFactory.default({ predefinedTranslations });

        await expect(service.applyDefaults('es', new Map())).rejects.toThrow(
          'This operation must be called within a transaction'
        );
      });
    });

    describe('applyDefaultsForKey', () => {
      const resetKey = async (locale: LanguageISO6391, key: string) =>
        withContext(async () => {
          const service = SystemUITranslationsServiceFactory.default({ predefinedTranslations });
          const defaults = await service.getDefaultsForKey(locale, key);
          await ExecutionContext.transactionManager.run(async () =>
            service.applyDefaults(locale, defaults)
          );
          return defaults.get(locale)?.[key];
        });

      it('should overwrite only the given key for the locale', async () => {
        await resetKey('es', 'Search');

        expect(await valuesFor('es')).toEqual({
          Search: 'Buscar',
          Legacy: 'Antiguo',
        });
      });

      it('should not change other keys on sibling languages that already have them', async () => {
        await resetKey('es', 'Search');

        expect(await valuesFor('en')).toEqual({
          Search: 'My search',
          Filters: 'My filters',
        });
      });

      it('should reject a key that is not in the predefined CSV', async () => {
        await expect(resetKey('es', 'Legacy')).rejects.toBeInstanceOf(
          PredefinedTranslationKeyNotFound
        );
      });
    });
  });
});
