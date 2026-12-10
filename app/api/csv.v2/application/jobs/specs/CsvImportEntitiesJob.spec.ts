// oxlint-disable max-lines
/* eslint-disable max-statements */
import { FileSystemStorage } from '#api/core/infrastructure/files/FileSystemStorage.js';
import { PathManager } from '#api/core/infrastructure/files/PathManager.js';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingPG } from '#api/utils/testing_pg.js';
import { tenants } from '#api/tenants/tenantContext.js';
import {
  applyCsvJobBackendFlags,
  clearCsvStores,
  csvJobBackendConfigs,
} from '../../../specs/csvBackendTest.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { Entity } from '#api/core/domain/entity/Entity.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { RelationshipSyncJob } from '#api/core/infrastructure/jobs/RelationshipSyncJob.js';
import { TestUtils } from '#api/common.v2/utils/Test.js';
import {
  CsvImportDomain,
  CsvImportStatus,
  ThesauriValuesCreation,
} from '../../../domain/CsvImport.js';
import { CsvImportRow } from '../../../domain/CsvImportRow.js';
import { RowErrorCode } from '../../../domain/CsvImportRowError.js';
import { CsvImportRelationshipValues } from '../../../domain/CsvImportRelationshipValues.js';
import { CsvImportThesauriValues } from '../../../domain/CsvImportThesauriValues.js';
import { CsvImportEntitiesJob } from '../CsvImportEntitiesJob.js';
import { CsvImportEntitiesJobFactory } from '../../../infrastructure/factories/CsvImportEntitiesJobFactory.js';
import { cleanupCsvV2QueueJobsByImportIds } from '../../../specs/helpers/queueTestCleanup.js';
import { EntitiesDataSource } from '#api/core/application/contracts/EntitiesDataSource.js';

jest.mock('#api/search/index.js', () => {
  const { elastic } = jest.requireActual('#api/search/elastic.js') as {
    elastic: Record<string, unknown>;
  };
  return {
    search: {
      indexEntities: jest.fn().mockResolvedValue(undefined),
      updateTemplatesMapping: jest.fn().mockResolvedValue(undefined),
    },
    elastic,
  };
});

const fixturesFactory = getFixturesFactory();

const fixtures = {
  settings: [
    {
      _id: fixturesFactory.id('csvImportSettings'),
      languages: [
        { key: 'en' as LanguageISO6391, label: 'English', default: true },
        { key: 'es' as LanguageISO6391, label: 'Spanish' },
      ],
      dateFormat: 'YYYY/MM/DD',
    },
  ],
  templates: [
    fixturesFactory.template('csvImportTemplate', [
      fixturesFactory.property('description', 'text'),
      fixturesFactory.property('rel_any', 'relationship', {
        content: '',
      }),
    ]),
    fixturesFactory.template('relatedAnyTemplate', [
      fixturesFactory.property('description', 'text'),
    ]),
    fixturesFactory.template('csvImportDateTemplate', [
      fixturesFactory.property('published_date', 'date'),
    ]),
    fixturesFactory.template('csvImportMultilingualTemplate', [
      fixturesFactory.property('text_field', 'text'),
      fixturesFactory.property('markdown_field', 'markdown'),
      fixturesFactory.property('link_field', 'link'),
      fixturesFactory.property('image_field', 'image'),
      fixturesFactory.property('media_field', 'media'),
    ]),
    fixturesFactory.template('csvImportSelectTemplate', [
      fixturesFactory.property('country', 'select', {
        content: fixturesFactory.id('csvImportCountries').toString(),
      }),
    ]),
  ],
  dictionaries: [fixturesFactory.thesauri('csvImportCountries', [['brazil-id', 'Brazil']])],
};

const createCallbacks = () => ({
  onStart: jest.fn(),
  onProgress: jest.fn(),
  onSuccess: jest.fn(),
  onError: jest.fn(),
});

const stageRows = async (
  rowsDS: {
    insertMany: (rows: CsvImportRow[]) => Promise<void>;
  },
  params: { csv: string; importId: string }
) => {
  const parsed = params.csv.trim().split('\n');
  const headers = parsed
    .shift()!
    .split(',')
    .map(cell => cell.trim());
  const rows = parsed.map((line, index) =>
    CsvImportRow.create({
      id: fixturesFactory.idString(`${params.importId}-row-${index}`),
      importId: params.importId,
      rowIndex: index,
      headers,
      values: line.split(',').map(cell => cell.trim().replace(/^"|"$/g, '')),
    })
  );
  await rowsDS.insertMany(rows);
};

const insertImport = async (
  csvImportsDS: { insert: (doc: any) => Promise<void> },
  params: {
    importId: string;
    templateId: string;
    userId: string;
    thesauriValuesCreation?: ThesauriValuesCreation;
  }
) => {
  const csvImport = CsvImportDomain.withStorage(
    CsvImportDomain.create({
      id: params.importId,
      templateId: params.templateId,
      createdBy: params.userId,
      file: { originalName: 'import.csv', mimeType: 'text/csv', size: 10 },
      thesauriValuesCreation: params.thesauriValuesCreation ?? ThesauriValuesCreation.Allowed,
    }),
    `csv-imports/${params.importId}/original.csv`
  );
  await csvImportsDS.insert(csvImport);
};

const stageRelationshipValues = async (
  relationshipValuesDS: {
    replaceValues: (importId: string, docs: CsvImportRelationshipValues[]) => Promise<void>;
  },
  params: {
    importId: string;
    values: CsvImportRelationshipValues['values'];
  }
) => {
  await relationshipValuesDS.replaceValues(params.importId, [
    CsvImportRelationshipValues.create({
      id: fixturesFactory.idString(`${params.importId}-rel-values`),
      importId: params.importId,
      templateId: '',
      values: params.values,
      createdAt: Date.now(),
    }),
  ]);
};

const buildUseCase = () => {
  const fileStorage = new FileSystemStorage(new PathManager({ tenant: tenants.current() }));
  const jobsDispatcher: jest.Mocked<JobsDispatcher> = TestUtils.mockClass<JobsDispatcher>({
    dispatch: jest.fn().mockResolvedValue(undefined),
    dispatchMany: jest
      .fn()
      .mockImplementation(async (callback: (dispatch: any) => Promise<void>) => {
        await callback(jobsDispatcher.dispatch);
      }),
  }) as jest.Mocked<JobsDispatcher>;

  const {
    useCase,
    csvImportsDS,
    rowsDS,
    rowErrorsDS,
    entitiesDS,
    relationshipValuesDS,
    thesauriValuesDS,
  } = CsvImportEntitiesJobFactory.build({
    fileStorage,
    batchSize: 2,
    jobsDispatcher,
  });

  return {
    useCase,
    csvImportsDS,
    rowsDS,
    rowErrorsDS,
    entitiesDS,
    relationshipValuesDS,
    thesauriValuesDS,
    jobsDispatcher,
  };
};

const itWithContext = (name: string, fn: () => Promise<void>) =>
  it(name, async () => testingEnvironment.runWithContext(fn));

const runSingleRowImport = async (params: {
  useCase: CsvImportEntitiesJob;
  csvImportsDS: { insert: (doc: any) => Promise<void>; getById: (id: string) => any };
  rowsDS: { insertMany: (rows: CsvImportRow[]) => Promise<void> };
  rowErrorsDS: { countByImport: (importId: string) => Promise<number> };
  importId: string;
  templateId: string;
  userId: string;
}) => {
  await insertImport(params.csvImportsDS, {
    importId: params.importId,
    templateId: params.templateId,
    userId: params.userId,
  });
  await stageRows(params.rowsDS, {
    importId: params.importId,
    csv: 'title,description\nMy Title,Some description',
  });
  const callbacks = createCallbacks();
  await params.useCase.execute({ importId: params.importId, callbacks });
  const updatedImport = (await params.csvImportsDS.getById(params.importId)).getDataOrThrow();
  const rowErrorsCount = await params.rowErrorsDS.countByImport(params.importId);
  return { callbacks, updatedImport, rowErrorsCount };
};

const expectImportState = (updatedImport: {
  status: CsvImportStatus;
  stats?: { entitiesCreated?: number; rowsProcessed?: number; rowsFailed?: number };
  rowErrors?: unknown;
  failure?: unknown;
}) => {
  expect(updatedImport.status).toBe(CsvImportStatus.ImportEntitiesDone);
  expect(updatedImport.stats).toEqual(
    expect.objectContaining({
      entitiesCreated: 1,
      rowsProcessed: 1,
      rowsFailed: 0,
    })
  );
  expect(updatedImport.rowErrors ?? undefined).toBeUndefined();
  expect(updatedImport.failure ?? undefined).toBeUndefined();
};

const fetchEntitiesByTemplate = async (entitiesDS: EntitiesDataSource, templateId: string) => {
  const result = await entitiesDS.getEntitiesByTemplateId(templateId);
  return result.all();
};

const expectCallbacksForSingleRow = (
  callbacks: ReturnType<typeof createCallbacks>,
  importId: string
) => {
  expect(callbacks.onStart).toHaveBeenCalledWith({ importId });
  expect(callbacks.onProgress).toHaveBeenCalledWith(
    expect.objectContaining({
      importId,
      processedRows: 1,
      totalRows: 1,
      batchIndex: 1,
      batchCount: 1,
      entitiesCreatedInBatch: 1,
    })
  );
  expect(callbacks.onSuccess).toHaveBeenCalledWith({ importId });
};

const expectEntityContent = (entity: Entity) => {
  const translation = entity.getTranslation('en');
  expect(translation.title.value[0].value).toBe('My Title');
  expect(translation.getValue('description').value[0].value).toBe('Some description');
};

describe('CsvImportEntitiesJob (integration)', () => {
  const [template] = fixtures.templates;
  const templateId = template._id.toString();
  const relatedTemplateId = fixtures.templates[1]._id.toString();
  const dateTemplateId = fixtures.templates[2]._id.toString();
  const multilingualTemplateId = fixtures.templates[3]._id.toString();
  const selectTemplateId = fixtures.templates[4]._id.toString();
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
        ['entities', 'files'].map(async collectionName => {
          const collection = testingEnvironment.db.getCollection(collectionName);
          if (collection) {
            await collection.deleteMany({});
          }
        })
      );
      await testingPG.clear(['entities', 'files']);
      await clearCsvStores();
    });

    itWithContext('should create entities from staged rows and update stats', async () => {
      const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS } = buildUseCase();
      const importId = fixturesFactory.idString('import-entities-basic');
      createdImportIds.push(importId);
      const userId = fixturesFactory.idString('import-entities-user');

      const { callbacks, updatedImport, rowErrorsCount } = await runSingleRowImport({
        useCase,
        csvImportsDS,
        rowsDS,
        rowErrorsDS,
        importId,
        templateId,
        userId,
      });

      expectCallbacksForSingleRow(callbacks, importId);
      expectImportState(updatedImport);
      expect(rowErrorsCount).toBe(0);

      const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);
      expect(entities).toHaveLength(1);
      expectEntityContent(entities[0]);
    });

    itWithContext(
      'should keep language-specific values for all non-synced properties',
      async () => {
        await testingEnvironment.setFixtures({
          ...fixtures,
          settings: [
            {
              ...fixtures.settings[0],
              languages: [
                { key: 'en' as LanguageISO6391, label: 'English', default: true },
                { key: 'es' as LanguageISO6391, label: 'Spanish' },
                { key: 'fr' as LanguageISO6391, label: 'French' },
              ],
            },
          ],
        });

        const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-multilingual-props');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-multilingual-props-user');

        await insertImport(csvImportsDS, {
          importId,
          templateId: multilingualTemplateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: [
            [
              'title__en',
              'title__es',
              'title__fr',
              'text_field__en',
              'text_field__es',
              'text_field__fr',
              'markdown_field__en',
              'markdown_field__es',
              'markdown_field__fr',
              'link_field__en',
              'link_field__es',
              'link_field__fr',
              'image_field__en',
              'image_field__es',
              'image_field__fr',
              'media_field__en',
              'media_field__es',
              'media_field__fr',
            ].join(','),
            [
              'Promoting – test EN',
              'Promoción – test ES',
              'Promouvoir – test FR',
              'Text EN',
              'Texto ES',
              'Texte FR',
              '**Markdown EN**',
              '**Markdown ES**',
              '**Markdown FR**',
              'Label EN|http://example.com/en',
              'Label ES|http://example.com/es',
              'Label FR|http://example.com/fr',
              'http://example.com/en.png',
              'http://example.com/es.png',
              'http://example.com/fr.png',
              'video-en.mp4',
              'video-es.mp4',
              'video-fr.mp4',
            ].join(','),
          ].join('\n'),
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        const rowErrorsCount = await rowErrorsDS.countByImport(importId);
        const entities = await fetchEntitiesByTemplate(entitiesDS, multilingualTemplateId);

        expectCallbacksForSingleRow(callbacks, importId);
        expectImportState(updatedImport);
        expect(rowErrorsCount).toBe(0);
        expect(entities).toHaveLength(1);

        const [entity] = entities;
        expect(entity.getTitle('en')).toBe('Promoting – test EN');
        expect(entity.getTitle('es')).toBe('Promoción – test ES');
        expect(entity.getTitle('fr')).toBe('Promouvoir – test FR');

        const expectedByLanguage = {
          en: {
            text: 'Text EN',
            markdown: '**Markdown EN**',
            link: { label: 'Label EN', url: 'http://example.com/en' },
            image: 'http://example.com/en.png',
            media: 'video-en.mp4',
          },
          es: {
            text: 'Texto ES',
            markdown: '**Markdown ES**',
            link: { label: 'Label ES', url: 'http://example.com/es' },
            image: 'http://example.com/es.png',
            media: 'video-es.mp4',
          },
          fr: {
            text: 'Texte FR',
            markdown: '**Markdown FR**',
            link: { label: 'Label FR', url: 'http://example.com/fr' },
            image: 'http://example.com/fr.png',
            media: 'video-fr.mp4',
          },
        } as const;

        (['en', 'es', 'fr'] as const).forEach(language => {
          const expected = expectedByLanguage[language];

          expect(entity.getValue('text_field', language).value[0].value).toBe(expected.text);
          expect(entity.getValue('markdown_field', language).value[0].value).toBe(
            expected.markdown
          );
          expect(entity.getValue('link_field', language).value[0].value).toEqual(expected.link);
          expect(entity.getValue('image_field', language).value[0].value).toBe(expected.image);
          expect(entity.getValue('media_field', language).value[0].value).toBe(expected.media);
        });
      }
    );

    itWithContext('should copy an unsuffixed title to every instance language', async () => {
      await testingEnvironment.setFixtures({
        ...fixtures,
        settings: [
          {
            ...fixtures.settings[0],
            languages: [
              { key: 'en' as LanguageISO6391, label: 'English', default: true },
              { key: 'es' as LanguageISO6391, label: 'Spanish' },
              { key: 'fr' as LanguageISO6391, label: 'French' },
            ],
          },
        ],
      });

      const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS } = buildUseCase();
      const importId = fixturesFactory.idString('import-entities-plain-title-all-languages');
      createdImportIds.push(importId);
      const userId = fixturesFactory.idString('import-entities-plain-title-all-languages-user');

      await insertImport(csvImportsDS, {
        importId,
        templateId,
        userId,
      });
      await stageRows(rowsDS, {
        importId,
        csv: 'title,description\nShared Title,Shared description',
      });

      const callbacks = createCallbacks();
      await useCase.execute({ importId, callbacks });

      const rowErrorsCount = await rowErrorsDS.countByImport(importId);
      const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);

      expect(rowErrorsCount).toBe(0);
      expect(entities).toHaveLength(1);
      expect(entities[0].getTitle('en')).toBe('Shared Title');
      expect(entities[0].getTitle('es')).toBe('Shared Title');
      expect(entities[0].getTitle('fr')).toBe('Shared Title');
      expect(callbacks.onSuccess).toHaveBeenCalledWith({ importId });
    });

    itWithContext(
      'should fail the import when language-suffixed headers omit an instance language',
      async () => {
        await testingEnvironment.setFixtures({
          ...fixtures,
          settings: [
            {
              ...fixtures.settings[0],
              languages: [
                { key: 'en' as LanguageISO6391, label: 'English', default: true },
                { key: 'es' as LanguageISO6391, label: 'Spanish' },
                { key: 'fr' as LanguageISO6391, label: 'French' },
              ],
            },
          ],
        });

        const { useCase, csvImportsDS, rowsDS, entitiesDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-partial-title-languages');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-partial-title-languages-user');

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: [
            'title__en,title__es,description',
            'Promoting – test EN,Promoción – test ES,Shared description',
          ].join('\n'),
        });

        const callbacks = createCallbacks();
        await expect(useCase.execute({ importId, callbacks })).rejects.toThrow();

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);

        expect(updatedImport.status).toBe(CsvImportStatus.Failed);
        expect(entities).toHaveLength(0);
        expect(callbacks.onSuccess).not.toHaveBeenCalled();
        expect(callbacks.onError).toHaveBeenCalled();
      }
    );

    itWithContext('should fail a row when a language-specific title value is blank', async () => {
      await testingEnvironment.setFixtures({
        ...fixtures,
        settings: [
          {
            ...fixtures.settings[0],
            languages: [
              { key: 'en' as LanguageISO6391, label: 'English', default: true },
              { key: 'es' as LanguageISO6391, label: 'Spanish' },
              { key: 'fr' as LanguageISO6391, label: 'French' },
            ],
          },
        ],
      });

      const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS } = buildUseCase();
      const importId = fixturesFactory.idString('import-entities-blank-title-language');
      createdImportIds.push(importId);
      const userId = fixturesFactory.idString('import-entities-blank-title-language-user');

      await insertImport(csvImportsDS, {
        importId,
        templateId,
        userId,
      });
      await stageRows(rowsDS, {
        importId,
        csv: [
          'title__en,title__es,title__fr,description',
          'Promoting – test EN,Promoción – test ES,,Shared description',
        ].join('\n'),
      });

      const callbacks = createCallbacks();
      await useCase.execute({ importId, callbacks });

      const persistedErrors = await rowErrorsDS.getByImport(importId);
      const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);

      expect(persistedErrors).toHaveLength(1);
      expect(persistedErrors[0].code).toBe(RowErrorCode.ValueRequired);
      expect(persistedErrors[0].property).toBe('title');
      expect(persistedErrors[0].message.toLowerCase()).toContain('required');
      expect(entities).toHaveLength(0);
      expect(callbacks.onSuccess).toHaveBeenCalledWith({ importId });
    });

    itWithContext(
      'should allow blank values for non-title language columns when all languages are present',
      async () => {
        await testingEnvironment.setFixtures({
          ...fixtures,
          settings: [
            {
              ...fixtures.settings[0],
              languages: [
                { key: 'en' as LanguageISO6391, label: 'English', default: true },
                { key: 'es' as LanguageISO6391, label: 'Spanish' },
                { key: 'fr' as LanguageISO6391, label: 'French' },
              ],
            },
          ],
        });

        const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-blank-text-language');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-blank-text-language-user');

        await insertImport(csvImportsDS, {
          importId,
          templateId: multilingualTemplateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: [
            'title__en,title__es,title__fr,text_field__en,text_field__es,text_field__fr',
            'Title EN,Title ES,Title FR,Text EN,,Text FR',
          ].join('\n'),
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });

        const rowErrorsCount = await rowErrorsDS.countByImport(importId);
        const entities = await fetchEntitiesByTemplate(entitiesDS, multilingualTemplateId);

        expect(rowErrorsCount).toBe(0);
        expect(entities).toHaveLength(1);
        expect(entities[0].getTitle('en')).toBe('Title EN');
        expect(entities[0].getTitle('es')).toBe('Title ES');
        expect(entities[0].getTitle('fr')).toBe('Title FR');
        expect(entities[0].getValue('text_field', 'en').value[0].value).toBe('Text EN');
        expect(entities[0].getValue('text_field', 'es').value).toEqual([]);
        expect(entities[0].getValue('text_field', 'fr').value[0].value).toBe('Text FR');
      }
    );

    itWithContext(
      'should update an existing entity when id is provided and count entitiesUpdated',
      async () => {
        const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-update-by-id');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-update-by-id-user');
        const sharedId = fixturesFactory.idString('existing-entity-shared-id');

        await testingEnvironment.setFixtures({
          ...fixtures,
          entities: [
            {
              _id: fixturesFactory.id('existing-entity-en'),
              sharedId,
              title: 'Old title',
              language: 'en',
              template: fixtures.templates[0]._id,
              metadata: { description: [{ value: 'Old description' }] },
              user: fixturesFactory.id('import-entities-update-by-id-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
            {
              _id: fixturesFactory.id('existing-entity-es'),
              sharedId,
              title: 'Titulo viejo',
              language: 'es',
              template: fixtures.templates[0]._id,
              metadata: { description: [{ value: 'Descripcion vieja' }] },
              user: fixturesFactory.id('import-entities-update-by-id-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
          ],
        });

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: `id,title\n${sharedId},Updated title`,
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        const rowErrorsCount = await rowErrorsDS.countByImport(importId);
        const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);

        expect(updatedImport.status).toBe(CsvImportStatus.ImportEntitiesDone);
        expect(updatedImport.stats).toEqual(
          expect.objectContaining({
            entitiesCreated: 0,
            entitiesUpdated: 1,
            rowsProcessed: 1,
            rowsFailed: 0,
          })
        );
        expect(rowErrorsCount).toBe(0);
        expect(entities).toHaveLength(1);
        expect(entities[0].getTranslation('en').title.value[0].value).toBe('Updated title');
        expect(entities[0].getTranslation('en').getValue('description').value).toEqual([]);
        expect(callbacks.onProgress).toHaveBeenCalledWith(
          expect.objectContaining({
            importId,
            entitiesCreatedInBatch: 0,
            entitiesUpdatedInBatch: 1,
          })
        );
      }
    );

    itWithContext(
      'should register ID_NOT_FOUND_IN_TEMPLATE when id does not belong to import template',
      async () => {
        const { useCase, csvImportsDS, rowsDS, rowErrorsDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-update-id-template-mismatch');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-update-id-template-mismatch-user');
        const sharedId = fixturesFactory.idString('existing-other-template-shared-id');

        await testingEnvironment.db.getCollection('entities')!.insertMany([
          {
            _id: fixturesFactory.id('existing-other-template-en'),
            sharedId,
            title: 'Other template entity',
            language: 'en',
            template: fixtures.templates[1]._id,
            metadata: {},
            user: fixturesFactory.id('import-entities-update-id-template-mismatch-user'),
            creationDate: Date.now(),
            editDate: Date.now(),
            published: false,
          },
          {
            _id: fixturesFactory.id('existing-other-template-es'),
            sharedId,
            title: 'Entidad de otra plantilla',
            language: 'es',
            template: fixtures.templates[1]._id,
            metadata: {},
            user: fixturesFactory.id('import-entities-update-id-template-mismatch-user'),
            creationDate: Date.now(),
            editDate: Date.now(),
            published: false,
          },
        ]);

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: `id,title,description\n${sharedId},Updated title,Updated description`,
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });

        const persistedErrors = await rowErrorsDS.getByImport(importId);
        expect(persistedErrors).toHaveLength(1);
        expect(persistedErrors[0].code).toBe(RowErrorCode.IdNotFoundInTemplate);
        expect(persistedErrors[0].message).toBe('id not found in template');
        expect(persistedErrors[0].property).toBe('id');
        expect(persistedErrors[0].rawValue).toBe(sharedId);

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        expect(updatedImport.stats).toEqual(
          expect.objectContaining({
            entitiesCreated: 0,
            entitiesUpdated: 0,
            rowsProcessed: 1,
            rowsFailed: 1,
          })
        );
      }
    );

    itWithContext(
      'should import rows with any-template relationship when there is a unique match',
      async () => {
        const {
          useCase,
          csvImportsDS,
          rowsDS,
          rowErrorsDS,
          entitiesDS,
          jobsDispatcher,
          relationshipValuesDS,
        } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-any-relationship');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-any-user');
        const relatedSharedId = fixturesFactory.idString('related-any-shared');

        await testingEnvironment.setFixtures({
          ...fixtures,
          entities: [
            {
              _id: fixturesFactory.id('related-any-en'),
              sharedId: relatedSharedId,
              title: 'Related Any',
              language: 'en',
              template: fixtures.templates[1]._id,
              metadata: {},
              user: fixturesFactory.id('import-entities-any-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
            {
              _id: fixturesFactory.id('related-any-es'),
              sharedId: relatedSharedId,
              title: 'Related Any',
              language: 'es',
              template: fixtures.templates[1]._id,
              metadata: {},
              user: fixturesFactory.id('import-entities-any-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
          ],
        });

        await stageRelationshipValues(relationshipValuesDS, {
          importId,
          values: [
            {
              label: 'Related Any',
              matches: [{ sharedId: relatedSharedId, templateId: relatedTemplateId }],
            },
          ],
        });

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: 'title,description,rel_any\nMy Title,Some description,Related Any',
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });
        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        const rowErrorsCount = await rowErrorsDS.countByImport(importId);

        expectCallbacksForSingleRow(callbacks, importId);
        expectImportState(updatedImport);
        expect(rowErrorsCount).toBe(0);

        const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);
        expect(entities).toHaveLength(1);
        const translation = entities[0].getTranslation('en');
        expect(translation.getValue('rel_any').value).toEqual([
          expect.objectContaining({ value: relatedSharedId }),
        ]);
        expect(jobsDispatcher.dispatch).toHaveBeenCalledWith(
          RelationshipSyncJob,
          expect.objectContaining({
            templateId,
            targetLanguage: 'en',
            sharedId: expect.any(String),
          })
        );
        const relationshipSyncCall = jobsDispatcher.dispatch.mock.calls.find(
          ([job]) => job === RelationshipSyncJob
        );
        expect(relationshipSyncCall?.[1]).not.toHaveProperty('tenantName');
      }
    );

    itWithContext(
      'should import rows with multiple any-template relationships separated by pipe',
      async () => {
        const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS, relationshipValuesDS } =
          buildUseCase();
        const importId = fixturesFactory.idString('import-entities-any-relationship-multi');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-any-multi-user');
        const relatedSharedIdA = fixturesFactory.idString('related-any-shared-a');
        const relatedSharedIdB = fixturesFactory.idString('related-any-shared-b');

        await testingEnvironment.setFixtures({
          ...fixtures,
          entities: [
            {
              _id: fixturesFactory.id('related-any-a-en'),
              sharedId: relatedSharedIdA,
              title: 'Related Any A',
              language: 'en',
              template: fixtures.templates[1]._id,
              metadata: {},
              user: fixturesFactory.id('import-entities-any-multi-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
            {
              _id: fixturesFactory.id('related-any-a-es'),
              sharedId: relatedSharedIdA,
              title: 'Related Any A',
              language: 'es',
              template: fixtures.templates[1]._id,
              metadata: {},
              user: fixturesFactory.id('import-entities-any-multi-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
            {
              _id: fixturesFactory.id('related-any-b-en'),
              sharedId: relatedSharedIdB,
              title: 'Related Any B',
              language: 'en',
              template: fixtures.templates[1]._id,
              metadata: {},
              user: fixturesFactory.id('import-entities-any-multi-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
            {
              _id: fixturesFactory.id('related-any-b-es'),
              sharedId: relatedSharedIdB,
              title: 'Related Any B',
              language: 'es',
              template: fixtures.templates[1]._id,
              metadata: {},
              user: fixturesFactory.id('import-entities-any-multi-user'),
              creationDate: Date.now(),
              editDate: Date.now(),
              published: false,
            },
          ],
        });

        await stageRelationshipValues(relationshipValuesDS, {
          importId,
          values: [
            {
              label: 'Related Any A',
              matches: [{ sharedId: relatedSharedIdA, templateId: relatedTemplateId }],
            },
            {
              label: 'Related Any B',
              matches: [{ sharedId: relatedSharedIdB, templateId: relatedTemplateId }],
            },
          ],
        });

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: 'title,description,rel_any\nMy Title,Some description,Related Any A|Related Any B',
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });
        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        const rowErrorsCount = await rowErrorsDS.countByImport(importId);

        expectCallbacksForSingleRow(callbacks, importId);
        expectImportState(updatedImport);
        expect(rowErrorsCount).toBe(0);

        const entities = await fetchEntitiesByTemplate(entitiesDS, templateId);
        expect(entities).toHaveLength(1);
        const translation = entities[0].getTranslation('en');
        expect(translation.getValue('rel_any').value).toEqual([
          expect.objectContaining({ value: relatedSharedIdA }),
          expect.objectContaining({ value: relatedSharedIdB }),
        ]);
      }
    );

    itWithContext(
      'preserves completed batch progress when cancelled before finalization',
      async () => {
        const { useCase, csvImportsDS, rowsDS, rowErrorsDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-cancelled-before-finalize');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-cancel-user');

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: 'title,description\nMy Title,Some description',
        });

        const callbacks = createCallbacks();
        callbacks.onProgress.mockImplementation(async () => {
          await csvImportsDS.cancel(importId);
        });

        await useCase.execute({ importId, callbacks });

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        const rowErrorsCount = await rowErrorsDS.countByImport(importId);

        expect(updatedImport.status).toBe(CsvImportStatus.Cancelled);
        expect(updatedImport.stats).toEqual(
          expect.objectContaining({
            rowsProcessed: 1,
            rowsFailed: 0,
          })
        );
        expect(rowErrorsCount).toBe(0);
        expect(callbacks.onSuccess).not.toHaveBeenCalled();
        expect(callbacks.onError).not.toHaveBeenCalled();
      }
    );

    itWithContext('persists relationship taxonomy metadata for failed rows', async () => {
      const { useCase, csvImportsDS, rowsDS, rowErrorsDS, relationshipValuesDS } = buildUseCase();
      const importId = fixturesFactory.idString('import-entities-relationship-failure');
      createdImportIds.push(importId);
      const userId = fixturesFactory.idString('import-entities-relationship-failure-user');

      await stageRelationshipValues(relationshipValuesDS, { importId, values: [] });

      await insertImport(csvImportsDS, {
        importId,
        templateId,
        userId,
      });
      await stageRows(rowsDS, {
        importId,
        csv: 'title,description,rel_any\nMy Title,Some description,Unknown Related',
      });

      const callbacks = createCallbacks();
      await useCase.execute({ importId, callbacks });

      const persistedErrors = await rowErrorsDS.getByImport(importId);
      expect(persistedErrors).toHaveLength(1);

      const [error] = persistedErrors;
      expect(error.code).toBe(RowErrorCode.RelationshipNotFound);
      expect(error.message).toBe('Relationship value could not be resolved to an existing entity.');
      expect(error.property).toBe('rel_any');
      expect(error.rawValue).toBe('Unknown Related');
      expect(error.details).toEqual({
        unresolved: [
          expect.objectContaining({
            token: 'Unknown Related',
            reason: 'not_found',
            scope: 'any-template',
          }),
        ],
      });

      const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
      expect(updatedImport.rowErrors).toEqual(
        expect.objectContaining({
          failedRows: 1,
          reportPath: `csv-imports/${importId}/reports/failed_rows.csv`,
        })
      );
    });

    itWithContext(
      'classifies empty lines as row errors and excludes them from failed-rows report artifact',
      async () => {
        const { useCase, csvImportsDS, rowsDS, rowErrorsDS, relationshipValuesDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-empty-line');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-empty-line-user');

        await stageRelationshipValues(relationshipValuesDS, { importId, values: [] });

        await insertImport(csvImportsDS, {
          importId,
          templateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: 'title,description\nMy Title,Some description\n,',
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });

        const persistedErrors = await rowErrorsDS.getByImport(importId);
        expect(persistedErrors).toHaveLength(1);
        expect(persistedErrors[0].code).toBe(RowErrorCode.RowEmptyOrMalformed);
        expect(persistedErrors[0].message).toBe('Empty line.');

        const updatedImport = (await csvImportsDS.getById(importId)).getDataOrThrow();
        expect(updatedImport.stats).toEqual(
          expect.objectContaining({
            rowsProcessed: 2,
            rowsFailed: 1,
          })
        );
        expect(updatedImport.rowErrors ?? undefined).toBeUndefined();
      }
    );

    itWithContext(
      'persists VALUE_INVALID_FORMAT for existing entity validation errors',
      async () => {
        const { useCase, csvImportsDS, rowsDS, rowErrorsDS, relationshipValuesDS } = buildUseCase();
        const importId = fixturesFactory.idString('import-entities-date-validation-failure');
        createdImportIds.push(importId);
        const userId = fixturesFactory.idString('import-entities-date-validation-failure-user');

        await stageRelationshipValues(relationshipValuesDS, { importId, values: [] });

        await insertImport(csvImportsDS, {
          importId,
          templateId: dateTemplateId,
          userId,
        });
        await stageRows(rowsDS, {
          importId,
          csv: 'title,published_date\nMy Title,not-a-date',
        });

        const callbacks = createCallbacks();
        await useCase.execute({ importId, callbacks });

        const persistedErrors = await rowErrorsDS.getByImport(importId);
        expect(persistedErrors).toHaveLength(1);

        const [error] = persistedErrors;
        expect(error.code).toBe(RowErrorCode.ValueInvalidFormat);
        expect(error.property).toBe('published_date');
        expect(error.rawValue).toBe('not-a-date');
        expect(error.message).toContain('Invalid value for "published_date".');
      }
    );

    itWithContext('should fail a row whose thesaurus value does not exist', async () => {
      const { useCase, csvImportsDS, rowsDS, rowErrorsDS, entitiesDS, thesauriValuesDS } =
        buildUseCase();
      const importId = fixturesFactory.idString('import-entities-unknown-thesaurus-value');
      createdImportIds.push(importId);
      const countriesId = fixtures.dictionaries[0]._id.toString();

      await insertImport(csvImportsDS, {
        importId,
        templateId: selectTemplateId,
        userId: fixturesFactory.idString('import-entities-unknown-thesaurus-value-user'),
        thesauriValuesCreation: ThesauriValuesCreation.Rejected,
      });
      await thesauriValuesDS.replacePendingValues(importId, [
        CsvImportThesauriValues.create({
          id: fixturesFactory.idString(`${importId}-thesauri-values`),
          importId,
          thesaurusId: countriesId,
          createdAt: Date.now(),
          entries: [],
        }),
      ]);
      await thesauriValuesDS.markAsApplied({
        importId,
        thesaurusId: countriesId,
        appliedAt: Date.now(),
        appliedValues: [{ label: 'Brazil', valueId: 'brazil-id' }],
        stats: { valuesObserved: 2, valuesCreated: 0 },
      });
      await stageRows(rowsDS, {
        importId,
        csv: ['title,country', 'Known country,Brazil', 'Unknown country,Portugal'].join('\n'),
      });

      await useCase.execute({ importId, callbacks: createCallbacks() });

      const persistedErrors = await rowErrorsDS.getByImport(importId);
      expect(persistedErrors).toEqual([
        expect.objectContaining({
          rowIndex: 1,
          code: RowErrorCode.ThesaurusValueNotFound,
          property: 'country',
          rawValue: 'Portugal',
          message:
            '"Portugal" is not a value of the thesaurus "csvImportCountries" used by "country". ' +
            "Editors can't add new thesaurus values: check the spelling, or ask an admin to add it.",
        }),
      ]);
      const entities = await fetchEntitiesByTemplate(entitiesDS, selectTemplateId);
      expect(
        entities.map(entity => entity.getTranslation('en' as LanguageISO6391).title.value[0].value)
      ).toEqual(['Known country']);
    });
  });
});
