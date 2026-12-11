/* eslint-disable max-statements, max-lines */
import { ObjectId } from 'mongodb';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingPG } from '#api/utils/testing_pg.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { TestUtils } from '#api/common.v2/utils/Test.js';
import {
  CsvImportDomain,
  CsvImportStatus,
  ThesauriValuesCreation,
} from '../../../domain/CsvImport.js';
import { CsvThesauriPendingEntry } from '../../../domain/CsvThesauriPendingValues.js';
import { CsvImportThesauriValues } from '../../../domain/CsvImportThesauriValues.js';
import { CsvCreateThesauriValuesJobFactory } from '../../../infrastructure/factories/CsvCreateThesauriValuesJobFactory.js';
import { cleanupCsvV2QueueJobsByImportIds } from '../../../specs/helpers/queueTestCleanup.js';
import {
  applyCsvJobBackendFlags,
  clearCsvStores,
  csvJobBackendConfigs,
  itWithContext,
} from '../../../specs/csvBackendTest.js';

const fixturesFactory = getFixturesFactory();

const fixtures = {
  settings: [
    {
      _id: fixturesFactory.id('csvCreateThesauriSettings'),
      languages: [
        { key: 'en' as LanguageISO6391, label: 'English', default: true },
        { key: 'es' as LanguageISO6391, label: 'Spanish' },
      ],
    },
  ],
  templates: [fixturesFactory.template('csvCreateThesauriTemplate', [])],
  dictionaries: [
    fixturesFactory.thesauri('csvCreateThesaurus', []),
    fixturesFactory.thesauri('csvCountriesThesaurus', [['brazil-id', 'Brazil']]),
  ],
};

const loadThesaurusLabels = async (postgresCore: boolean, thesaurusId: string) => {
  const thesauri = postgresCore
    ? await testingEnvironment.pg.getAllFrom<any>('thesauri')
    : await testingEnvironment.db.getAllFrom('dictionaries');
  const thesaurus = thesauri.find((t: any) => t._id.toString() === thesaurusId);
  return (thesaurus?.values || []).map((value: { label: string }) => value.label);
};

const createCallbacks = () => ({
  onStart: jest.fn(),
  onProgress: jest.fn(),
  onSuccess: jest.fn(),
  onError: jest.fn(),
});

const mapTranslationRow = ({
  tenant_id: _tenantId,
  context_id,
  context_type,
  context_label,
  ...rest
}: {
  tenant_id: string;
  context_id: string;
  context_type: string;
  context_label: string;
  _id: string;
  key: string;
  language: string;
  value: string;
}) => ({
  ...rest,
  _id: new ObjectId(rest._id),
  context: { id: context_id, type: context_type, label: context_label },
});

const loadTranslations = async (params: {
  postgresCore: boolean;
  contextId: string;
  keys: string[];
}) => {
  if (params.postgresCore) {
    const rows = await testingEnvironment.pg.getAllFrom<{
      tenant_id: string;
      context_id: string;
      context_type: string;
      context_label: string;
      _id: string;
      key: string;
      language: string;
      value: string;
    }>('translations');
    return rows
      .filter(row => row.context_id === params.contextId && params.keys.includes(row.key))
      .map(mapTranslationRow);
  }
  return testingEnvironment.db
    .getCollection('translationsV2')!
    .find({
      'context.id': params.contextId,
      key: { $in: params.keys },
    })
    .toArray();
};

describe('CsvCreateThesauriValuesJob (integration)', () => {
  const thesaurusId = fixtures.dictionaries[0]._id.toString();
  const templateId = fixtures.templates[0]._id.toString();
  const createdImportIds: string[] = [];

  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(csvJobBackendConfigs)('$name', ({ postgresCore }) => {
    beforeEach(async () => {
      applyCsvJobBackendFlags(postgresCore);
      jest.clearAllMocks();
      await testingEnvironment.setFixtures(fixtures);
      await cleanupCsvV2QueueJobsByImportIds(createdImportIds.splice(0));
      await Promise.all(
        ['translations_v2', 'translationsV2'].map(async collectionName => {
          const collection = testingEnvironment.db.getCollection(collectionName);
          if (collection) {
            await collection.deleteMany({});
          }
        })
      );
      await testingPG.clear(['translations']);
      await clearCsvStores();
    });

    itWithContext(
      'should append missing values, update translations, and persist stats',
      async () => {
        const jobsDispatcher: jest.Mocked<JobsDispatcher> = TestUtils.mockClass<JobsDispatcher>({
          dispatch: jest.fn().mockResolvedValue(undefined),
          dispatchMany: jest.fn().mockResolvedValue(undefined),
          deleteByParams: jest.fn().mockResolvedValue(undefined),
        }) as jest.Mocked<JobsDispatcher>;
        const { useCase, csvImportsDS, thesauriValuesDS } = CsvCreateThesauriValuesJobFactory.build(
          {
            jobsDispatcher,
          }
        );
        const importId = fixturesFactory.idString('create-thesauri-import');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('create-thesauri-user');

        const csvImport = CsvImportDomain.withStorage(
          CsvImportDomain.create({
            id: importId,
            templateId,
            file: { originalName: 'file.csv', mimeType: 'text/csv', size: 10 },
            createdBy: userId,
            thesauriValuesCreation: ThesauriValuesCreation.Allowed,
          }),
          `csv-imports/${importId}/original.csv`
        );

        await csvImportsDS.insert(csvImport);

        const entry = new CsvThesauriPendingEntry({
          propertyId: 'prop',
          propertyName: 'Property',
          thesaurusId,
          type: 'select',
        });
        const root = entry.ensureRoot({
          label: 'Country',
          normalized: 'country',
          languages: { en: 'Country', es: 'País' },
        });
        root.ensureChild({
          label: 'Country::City',
          normalized: 'country::city',
          languages: { en: 'City', es: 'Ciudad' },
        });

        await thesauriValuesDS.replacePendingValues(importId, [
          CsvImportThesauriValues.create({
            id: fixturesFactory.idString('thesauri-1'),
            importId,
            thesaurusId,
            createdAt: Date.now(),
            entries: [entry],
          }),
        ]);

        const callbacks = createCallbacks();
        await useCase.execute({
          importId,
          userId,
          callbacks,
        });

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        expect(updatedImport.status).toBe(CsvImportStatus.PreflightThesauriCreateDone);
        expect(updatedImport.stats).toEqual(
          expect.objectContaining({
            thesaurusValuesCreated: 2,
            thesaurusValuesObserved: 2,
            thesauriTouched: 1,
          })
        );

        const updatedPendingDocs = await thesauriValuesDS.getByImport(importId);
        expect(updatedPendingDocs).toHaveLength(1);
        expect(updatedPendingDocs[0].appliedValues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ label: 'Country', valueId: expect.any(String) }),
            expect.objectContaining({
              label: 'Country::City',
              parentLabel: 'Country',
              valueId: expect.any(String),
            }),
          ])
        );
        expect(updatedPendingDocs[0].stats).toEqual(
          expect.objectContaining({
            valuesCreated: 2,
            valuesObserved: 2,
          })
        );
        const translations = await loadTranslations({
          postgresCore,
          contextId: thesaurusId,
          keys: ['Country', 'Country::City'],
        });
        expect(translations).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ key: 'Country', language: 'en', value: 'Country' }),
            expect.objectContaining({ key: 'Country', language: 'es', value: 'País' }),
            expect.objectContaining({ key: 'Country::City', language: 'en', value: 'City' }),
            expect.objectContaining({ key: 'Country::City', language: 'es', value: 'Ciudad' }),
          ])
        );
        expect(translations).toHaveLength(4);
        expect(callbacks.onSuccess).toHaveBeenCalledWith({ importId });
      }
    );

    itWithContext(
      'should fallback missing locale values to the default language label',
      async () => {
        const jobsDispatcher: jest.Mocked<JobsDispatcher> = TestUtils.mockClass<JobsDispatcher>({
          dispatch: jest.fn().mockResolvedValue(undefined),
          dispatchMany: jest.fn().mockResolvedValue(undefined),
          deleteByParams: jest.fn().mockResolvedValue(undefined),
        }) as jest.Mocked<JobsDispatcher>;
        const { useCase, csvImportsDS, thesauriValuesDS } = CsvCreateThesauriValuesJobFactory.build(
          {
            jobsDispatcher,
          }
        );
        const importId = fixturesFactory.idString('create-thesauri-default-only-import');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('create-thesauri-default-only-user');

        const csvImport = CsvImportDomain.withStorage(
          CsvImportDomain.create({
            id: importId,
            templateId,
            file: { originalName: 'file.csv', mimeType: 'text/csv', size: 10 },
            createdBy: userId,
            thesauriValuesCreation: ThesauriValuesCreation.Allowed,
          }),
          `csv-imports/${importId}/original.csv`
        );
        await csvImportsDS.insert(csvImport);

        const entry = new CsvThesauriPendingEntry({
          propertyId: 'prop',
          propertyName: 'Property',
          thesaurusId,
          type: 'select',
        });
        entry.ensureRoot({
          label: 'Single Language Value',
          normalized: 'single language value',
          languages: { en: 'Single Language Value' },
        });

        await thesauriValuesDS.replacePendingValues(importId, [
          CsvImportThesauriValues.create({
            id: fixturesFactory.idString('thesauri-1'),
            importId,
            thesaurusId,
            createdAt: Date.now(),
            entries: [entry],
          }),
        ]);

        await useCase.execute({
          importId,
          userId,
          callbacks: createCallbacks(),
        });

        const translations = await loadTranslations({
          postgresCore,
          contextId: thesaurusId,
          keys: ['Single Language Value'],
        });

        expect(translations).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ language: 'en', value: 'Single Language Value' }),
            expect.objectContaining({ language: 'es', value: 'Single Language Value' }),
          ])
        );
        expect(translations).toHaveLength(2);
      }
    );

    itWithContext(
      'should not create missing values when the import does not allow it, but still resolve existing ones',
      async () => {
        const jobsDispatcher: jest.Mocked<JobsDispatcher> = TestUtils.mockClass<JobsDispatcher>({
          dispatch: jest.fn().mockResolvedValue(undefined),
          dispatchMany: jest.fn().mockResolvedValue(undefined),
          deleteByParams: jest.fn().mockResolvedValue(undefined),
        }) as jest.Mocked<JobsDispatcher>;
        const { useCase, csvImportsDS, thesauriValuesDS } = CsvCreateThesauriValuesJobFactory.build(
          { jobsDispatcher }
        );
        const countriesId = fixtures.dictionaries[1]._id.toString();
        const importId = fixturesFactory.idString('create-thesauri-rejected-import');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('create-thesauri-rejected-user');

        await csvImportsDS.insert(
          CsvImportDomain.withStorage(
            CsvImportDomain.create({
              id: importId,
              templateId,
              file: { originalName: 'file.csv', mimeType: 'text/csv', size: 10 },
              createdBy: userId,
              thesauriValuesCreation: ThesauriValuesCreation.Rejected,
            }),
            `csv-imports/${importId}/original.csv`
          )
        );

        const entry = new CsvThesauriPendingEntry({
          propertyId: 'country',
          propertyName: 'Country',
          thesaurusId: countriesId,
          type: 'select',
        });
        entry.ensureRoot({ label: 'Brazil', normalized: 'brazil', languages: { en: 'Brazil' } });
        entry.ensureRoot({
          label: 'Portugal',
          normalized: 'portugal',
          languages: { en: 'Portugal' },
        });
        await thesauriValuesDS.replacePendingValues(importId, [
          CsvImportThesauriValues.create({
            id: fixturesFactory.idString('thesauri-rejected-1'),
            importId,
            thesaurusId: countriesId,
            createdAt: Date.now(),
            entries: [entry],
          }),
        ]);

        const callbacks = createCallbacks();
        await useCase.execute({ importId, userId, callbacks });

        expect(await loadThesaurusLabels(postgresCore, countriesId)).toEqual(['Brazil']);
        const translations = await loadTranslations({
          postgresCore,
          contextId: countriesId,
          keys: ['Portugal'],
        });
        expect(translations).toHaveLength(0);

        const [pendingDoc] = await thesauriValuesDS.getByImport(importId);
        expect(pendingDoc.appliedValues).toEqual([{ label: 'Brazil', valueId: 'brazil-id' }]);
        expect(pendingDoc.stats).toEqual(
          expect.objectContaining({ valuesCreated: 0, valuesObserved: 2 })
        );
        expect(callbacks.onSuccess).toHaveBeenCalledWith({ importId });
      }
    );
  });
});
