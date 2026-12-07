/* eslint-disable max-statements */
import { ObjectId } from 'mongodb';

import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { TestUtils } from '#api/common.v2/utils/Test.js';
import { Dispatcher } from '#api/core/application/contracts/Dispatcher.js';
import {
  ThesaurusNameAlreadyExistsError,
  ThesaurusNotFoundError,
} from '#api/core/domain/thesaurus/errors.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { ThesauriDataSourceFactory } from '#api/core/infrastructure/factories/ThesauriDataSourceFactory.js';
import { DispatcherAdapter } from '#api/core/infrastructure/jobs/DispatcherAdapter.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { TranslationsDataSourceFactory } from '#api/core/infrastructure/factories/TranslationsDataSourceFactory.js';
import { tenants } from '#api/tenants/index.js';
import { User } from '#api/users.v2/model/User.js';
import { ThesauriService } from '../ThesauriService.js';
import { UpdateThesaurusUseCase } from '../UpdateThesaurus.js';
import { ThesauriDataSource } from '../contracts/ThesauriDataSource.js';
import { ThesaurusTranslationService } from '../thesaurusTranslationService/ThesaurusTranslationService.js';
import { factory, fixtures } from './UpdateThesaurusFixtures.js';

type CreateSutProps = {
  thesauriDS?: ThesauriDataSource;
  thesaurusTranslationService?: ThesaurusTranslationService;
  dispatcher?: Dispatcher;
};

type TestConfig = {
  name: string;
  postgresCore: boolean;
  getThesauri: () => Promise<Record<string, unknown>[]>;
  getTranslations: () => Promise<any[]>;
};

const mapTranslationRow = ({
  tenant_id: _,
  context_id,
  context_type,
  context_label,
  ...rest
}: any) => ({
  ...rest,
  _id: new ObjectId(rest._id),
  context: { id: context_id, type: context_type, label: context_label },
});

const testConfigs: TestConfig[] = [
  {
    name: 'Mongo',
    postgresCore: false,
    getThesauri: async () => testingEnvironment.db.getAllFrom('dictionaries'),
    getTranslations: async () => testingEnvironment.db.getAllFrom('translationsV2'),
  },
  {
    name: 'Postgres',
    postgresCore: true,
    getThesauri: async () =>
      testingEnvironment.pg
        .getAllFrom('thesauri')
        .then(rows => rows.map(({ tenant_id: _, ...rest }) => rest)),
    getTranslations: async () =>
      testingEnvironment.pg
        .getAllFrom<any>('translations')
        .then(rows => rows.map(mapTranslationRow)),
  },
];

describe('UpdateThesaurusUseCase', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(testConfigs)('$name', ({ postgresCore, getThesauri, getTranslations }) => {
    const getJobs = async () => testingEnvironment.jobs.getAll({ postgresCore });

    const sortByLanguageAndKey = <T>(rows: T[]) =>
      [...rows].sort((left, right) => {
        const a = left as { language?: string; key?: string };
        const b = right as { language?: string; key?: string };
        return `${a.language}:${a.key}`.localeCompare(`${b.language}:${b.key}`);
      });

    const createSut = (props?: CreateSutProps) =>
      testingEnvironment.runWithContext(
        () => {
          const { transactionManager } = ExecutionContext;

          const dispatcher =
            props?.dispatcher ?? new DispatcherAdapter(ExecutionContext.jobsDispatcher);

          const thesauriDS =
            props?.thesauriDS ?? ThesauriDataSourceFactory.default({ transactionManager });
          const settingsDS = SettingsDataSourceFactory.default({
            transactionManager: ExecutionContext.mongoTransactionManager,
          });
          const translationsDS = TranslationsDataSourceFactory.default({ transactionManager });
          const thesaurusTranslationService =
            props?.thesaurusTranslationService ??
            new ThesaurusTranslationService({
              settingsDS,
              translationsDS,
            });
          const thesauriService = new ThesauriService({
            dispatcher,
            thesauriDS,
            thesaurusTranslationService,
          });

          const sut = new UpdateThesaurusUseCase(
            {
              thesauriDS,
              dispatcher,
              transactionManager,
              thesauriService,
            },
            { tenant: ExecutionContext.tenant, actor: ExecutionContext.actor }
          );

          return { sut };
        },
        {
          actor: User.createFrom({
            _id: factory.id('user1'),
            username: 'username',
            email: 'email@email.com',
            role: 'admin',
            groups: [],
          }),
          ...(postgresCore
            ? {
                tenant: {
                  ...testingTenants.current(),
                  featureFlags: { postgresCore: true },
                },
              }
            : {}),
        }
      );

    beforeEach(async () => {
      await testingEnvironment.setFixtures(fixtures);
      await testingEnvironment.jobs.clear();
    });

    it('should update thesaurus', async () => {
      const { sut } = createSut();

      const thesauri = await getThesauri();
      const before = thesauri.find((t: any) => t.name === 'Countries')! as any;

      await sut.execute({
        id: before._id.toString(),
        name: 'Updated Countries',
        values: [
          { ...before.values[0], label: 'USA Updated' },
          { label: 'Brazil Created' },
          {
            ...before.values[2],
            label: 'Europe Updated',
            values: [before.values[2].values![0], { label: 'France Created' }],
          },
          { id: 'created_on_the_client', label: 'Created on the client' },
        ],
      });

      const jobs = await getJobs();
      const after = (await getThesauri()).find((t: any) => t.name === 'Updated Countries')!;
      const translations = await getTranslations();

      expect(after).toEqual({
        _id: before._id,
        name: 'Updated Countries',
        values: [
          { id: before.values[0].id, label: 'USA Updated' },
          { id: expect.any(String), label: 'Brazil Created' },
          {
            id: before.values[2].id,
            label: 'Europe Updated',
            values: [
              { id: before.values[2].values![0].id, label: 'France' },
              { id: expect.any(String), label: 'France Created' },
            ],
          },
          { id: 'created_on_the_client', label: 'Created on the client' },
        ],
      });

      expect(sortByLanguageAndKey(translations)).toEqual(
        sortByLanguageAndKey([
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'Updated Countries',
            language: 'en',
            value: 'Updated Countries',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'USA Updated',
            language: 'en',
            value: 'USA Updated',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'Europe Updated',
            language: 'en',
            value: 'Europe Updated',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'France',
            language: 'en',
            value: 'France',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'Updated Countries',
            language: 'es',
            value: 'Countries ES',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'USA Updated',
            language: 'es',
            value: 'USA ES',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'Europe Updated',
            language: 'es',
            value: 'Europe ES',
          },
          {
            _id: expect.any(ObjectId),
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
            key: 'France',
            language: 'es',
            value: 'France ES',
          },
          {
            _id: expect.any(ObjectId),
            key: 'Brazil Created',
            value: 'Brazil Created',
            language: 'en',
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
          },
          {
            _id: expect.any(ObjectId),
            key: 'France Created',
            value: 'France Created',
            language: 'en',
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
          },
          {
            _id: expect.any(ObjectId),
            key: 'Created on the client',
            value: 'Created on the client',
            language: 'en',
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
          },
          {
            _id: expect.any(ObjectId),
            key: 'Brazil Created',
            value: 'Brazil Created',
            language: 'es',
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
          },
          {
            _id: expect.any(ObjectId),
            key: 'France Created',
            value: 'France Created',
            language: 'es',
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
          },
          {
            _id: expect.any(ObjectId),
            key: 'Created on the client',
            value: 'Created on the client',
            language: 'es',
            context: {
              type: 'Thesaurus',
              label: 'Updated Countries',
              id: before._id.toString(),
            },
          },
        ])
      );

      expect(jobs.length).toBe(1);
      expect(jobs).toMatchObject([
        {
          name: 'DenormalizeEntitiesHandler',
          params: {
            thesaurusId: before._id.toString(),
            valueIds: [
              before.values[0].id,
              before.values[2].id,
              before.values[1].id,
              before.values[2].values![1].id,
            ],
          },
        },
      ]);
      expect(jobs[0].params).not.toHaveProperty('tenantName');
    });

    it('should throw when thesaurus does not exists', async () => {
      const { sut } = createSut();

      await expect(
        sut.execute({
          id: new ObjectId().toString(),
          name: 'Updated Countries',
          values: [],
        })
      ).rejects.toThrow(ThesaurusNotFoundError);
    });

    it('should reject updating a thesaurus to have duplicated labels', async () => {
      const { sut } = createSut();

      const thesauri = await getThesauri();
      const existing = thesauri.find((t: any) => t.name === 'Countries')! as any;

      await expect(
        sut.execute({
          id: existing._id.toString(),
          name: existing.name,
          values: [{ label: 'Duplicate' }, { label: 'Duplicate' }],
        })
      ).rejects.toThrow('has duplicated labels');
    });

    it('should reject updating a thesaurus to have duplicated labels within a group', async () => {
      const { sut } = createSut();

      const thesauri = await getThesauri();
      const existing = thesauri.find((t: any) => t.name === 'Countries')! as any;

      await expect(
        sut.execute({
          id: existing._id.toString(),
          name: existing.name,
          values: [
            {
              label: 'Group',
              values: [{ label: 'Duplicate' }, { label: 'Duplicate' }],
            },
          ],
        })
      ).rejects.toThrow('has duplicated labels');
    });

    it('should allow fixing a thesaurus that already has duplicated labels', async () => {
      const { sut } = createSut();

      await sut.execute({
        id: factory.id('duplicatedCountries').toString(),
        name: 'Duplicated Countries',
        values: [
          { id: 'dup-1', label: 'Unique One' },
          { id: 'dup-2', label: 'Unique Two' },
        ],
      });

      const thesauri = await getThesauri();
      const fixed = thesauri.find((t: any) => t.name === 'Duplicated Countries')! as any;

      expect(fixed.values).toEqual([
        { id: 'dup-1', label: 'Unique One' },
        { id: 'dup-2', label: 'Unique Two' },
      ]);
    });

    it('should allow fixing a thesaurus with duplicated group values', async () => {
      const { sut } = createSut();

      await sut.execute({
        id: factory.id('duplicatedGroup').toString(),
        name: 'Duplicated Group',
        values: [
          {
            id: 'group-1',
            label: 'Group',
            values: [
              { id: 'group-item-1', label: 'Unique One' },
              { id: 'group-item-2', label: 'Unique Two' },
            ],
          },
        ],
      });

      const thesauri = await getThesauri();
      const fixed = thesauri.find((t: any) => t.name === 'Duplicated Group')! as any;

      expect(fixed.values).toEqual([
        {
          id: 'group-1',
          label: 'Group',
          values: [
            { id: 'group-item-1', label: 'Unique One' },
            { id: 'group-item-2', label: 'Unique Two' },
          ],
        },
      ]);
    });

    it('should delete and re-dispatch denormalization jobs for the updated thesaurus', async () => {
      await testingEnvironment.jobs.insert(
        [
          {
            _id: factory.id('job_1'),
            namespace: tenants.current().name,
            name: 'DenormalizeEntitiesHandler',
            lockedUntil: Date.now() + 100000,
            params: {
              thesaurusId: factory.id('countries').toString(),
            },
            createdAt: Date.now(),
            failed: false,
            queue: 'default',
            retryCount: 0,
            options: {
              lockWindow: 30000,
              maxRetries: 2,
            },
          },
          {
            _id: factory.id('job_2'),
            name: 'DenormalizeEntitiesHandler',
            lockedUntil: 0,
            params: {
              thesaurusId: factory.id('countries').toString(),
            },
            createdAt: Date.now(),
            failed: false,
            namespace: tenants.current().name,
            queue: 'default',
            retryCount: 0,
            options: {
              lockWindow: 30000,
              maxRetries: 3,
            },
          },
          {
            _id: factory.id('job_3'),
            namespace: 'tenant_1',
            name: 'DenormalizeEntitiesHandler',
            params: {
              thesaurusId: factory.id('countries').toString(),
            },
            createdAt: Date.now(),
            failed: false,
            lockedUntil: 0,
            queue: 'default',
            retryCount: 0,
            options: {
              lockWindow: 30000,
              maxRetries: 3,
            },
          },
        ],
        { postgresCore }
      );

      const { sut } = createSut();

      await sut.execute({
        id: factory.id('countries').toString(),
        name: 'Updated Countries',
        values: [],
      });

      const jobs = await getJobs();
      const jobIds = jobs.map(job => String(job._id ?? job.id));

      expect(jobs).toHaveLength(3);
      expect(jobIds).toEqual(
        expect.arrayContaining([factory.id('job_1').toString(), factory.id('job_3').toString()])
      );
      expect(jobIds).not.toContain(factory.id('job_2').toString());
      expect(jobs).toEqual(
        TestUtils.arrayIncludesObjects([
          {
            name: 'DenormalizeEntitiesHandler',
            params: expect.objectContaining({
              thesaurusId: factory.id('countries').toString(),
            }),
          },
        ])
      );
      jobs.forEach(job => expect(job.params).not.toHaveProperty('tenantName'));
    });

    it('should revert when thesaurus update fails', async () => {
      const thesaurus = await testingEnvironment.runWithContext(
        async () => {
          const { transactionManager: tm } = ExecutionContext;
          return ThesauriDataSourceFactory.default({ transactionManager: tm })
            .getById(factory.id('countries').toString())
            .then(r => r.getDataOrThrow());
        },
        postgresCore
          ? { tenant: { ...testingTenants.current(), featureFlags: { postgresCore: true } } }
          : undefined
      );

      const thesauriDS = TestUtils.mockClass<ThesauriDataSource>({
        getById: jest.fn().mockResolvedValue({
          getDataOrThrow: jest.fn().mockReturnValue(thesaurus),
        }),
        exists: jest.fn().mockResolvedValue({ getDataOrThrow: jest.fn() }),
        update: jest.fn().mockRejectedValue(new Error('update error')),
      });

      const { sut } = createSut({ thesauriDS });

      const thesauri = await getThesauri();
      const thesaurusBefore = thesauri.find((t: any) => t.name === 'Countries')!;
      const translationsBefore = await getTranslations();
      const jobsBefore = await getJobs();

      await expect(
        sut.execute({
          id: factory.id('countries').toString(),
          name: 'Updated Countries',
          values: [],
        })
      ).rejects.toThrow('update error');

      const thesauriAfter = (await getThesauri()).find((t: any) => t.name === 'Countries')!;
      const translationsAfter = await getTranslations();
      const jobsAfter = await getJobs();

      expect(thesauriAfter).toEqual(thesaurusBefore);
      expect(translationsAfter).toEqual(translationsBefore);
      expect(jobsAfter).toEqual(jobsBefore);
    });

    if (!postgresCore) {
      it('should revert when translations update fails', async () => {
        const thesaurusTranslationService = TestUtils.mockClass<ThesaurusTranslationService>({
          update: jest.fn().mockRejectedValue(new Error('translation update error')),
        });

        const { sut } = createSut({ thesaurusTranslationService });

        const thesauri = await getThesauri();
        const thesaurusBefore = thesauri.find((t: any) => t.name === 'Countries')!;
        const translationsBefore = await testingEnvironment.db.getAllFrom('translationsV2');
        const jobsBefore = await getJobs();

        await expect(
          sut.execute({
            id: factory.id('countries').toString(),
            name: 'Updated Countries',
            values: [],
          })
        ).rejects.toThrow('translation update error');

        const thesauriAfter = (await getThesauri()).find((t: any) => t.name === 'Countries')!;
        const translationsAfter = await testingEnvironment.db.getAllFrom('translationsV2');
        const jobsAfter = await getJobs();

        expect(thesauriAfter).toEqual(thesaurusBefore);
        expect(translationsAfter).toEqual(translationsBefore);
        expect(jobsAfter).toEqual(jobsBefore);
      });

      it('should revert when delete of jobs fails', async () => {
        const dispatcher = TestUtils.mockClass<Dispatcher>({
          denormalizeThesaurus: jest.fn().mockRejectedValue(new Error('delete jobs error')),
        });

        const { sut } = createSut({ dispatcher });

        const thesauri = await getThesauri();
        const thesaurusBefore = thesauri.find((t: any) => t.name === 'Countries')!;
        const translationsBefore = await testingEnvironment.db.getAllFrom('translationsV2');
        const jobsBefore = await getJobs();

        await expect(
          sut.execute({
            id: factory.id('countries').toString(),
            name: 'Updated Countries',
            values: [],
          })
        ).rejects.toThrow('delete jobs error');

        const thesauriAfter = (await getThesauri()).find((t: any) => t.name === 'Countries')!;
        const translationsAfter = await testingEnvironment.db.getAllFrom('translationsV2');
        const jobsAfter = await getJobs();

        expect(thesauriAfter).toEqual(thesaurusBefore);
        expect(translationsAfter).toEqual(translationsBefore);
        expect(jobsAfter).toEqual(jobsBefore);
      });

      it('should revert when dispatching of jobs fails', async () => {
        const dispatcher = TestUtils.mockClass<Dispatcher>({
          denormalizeThesaurus: jest.fn().mockRejectedValue(new Error('dispatch jobs error')),
        });

        const { sut } = createSut({ dispatcher });

        const thesauri = await getThesauri();
        const thesaurusBefore = thesauri.find((t: any) => t.name === 'Countries')!;
        const translationsBefore = await testingEnvironment.db.getAllFrom('translationsV2');
        const jobsBefore = await getJobs();

        await expect(
          sut.execute({
            id: factory.id('countries').toString(),
            name: 'Updated Countries',
            values: [],
          })
        ).rejects.toThrow('dispatch jobs error');

        const thesauriAfter = (await getThesauri()).find((t: any) => t.name === 'Countries')!;
        const translationsAfter = await testingEnvironment.db.getAllFrom('translationsV2');
        const jobsAfter = await getJobs();

        expect(thesauriAfter).toEqual(thesaurusBefore);
        expect(translationsAfter).toEqual(translationsBefore);
        expect(jobsAfter).toEqual(jobsBefore);
      });
    }

    it('should persist reordered values without triggering translations or denormalization jobs', async () => {
      const { sut } = createSut();
      const thesauri = await getThesauri();
      const existing = thesauri.find((t: any) => t.name === 'Countries')! as any;
      const translationsBefore = await testingEnvironment.db.getAllFrom('translationsV2');

      const reorderedValues = [
        {
          ...existing.values[2],
          values: [existing.values[2].values![1], existing.values[2].values![0]],
        },
        existing.values[0],
        existing.values[1],
      ];

      await sut.execute({
        id: existing._id.toString(),
        name: existing.name,
        values: reorderedValues,
      });

      const after = (await getThesauri()).find((t: any) => t.name === 'Countries')! as any;
      const translationsAfter = await testingEnvironment.db.getAllFrom('translationsV2');
      const jobs = await getJobs();

      expect(after.values.map((value: any) => value.id)).toEqual(
        reorderedValues.map(value => value.id)
      );
      expect(after.values[0].values!.map((value: any) => value.id)).toEqual(
        reorderedValues[0].values!.map((value: any) => value.id)
      );
      expect(translationsAfter).toEqual(translationsBefore);
      expect(jobs).toHaveLength(0);
    });

    it('should do nothing when no changes are made', async () => {
      const { sut } = createSut();

      const thesauriBefore = await getThesauri();
      const translationsBefore = await testingEnvironment.db.getAllFrom('translationsV2');
      const jobsBefore = await getJobs();

      const existing = thesauriBefore.find((t: any) => t.name === 'Countries')! as any;

      await sut.execute({
        id: existing._id.toString(),
        name: existing.name,
        values: existing.values,
      });

      const thesauriAfter = await getThesauri();
      const translationsAfter = await testingEnvironment.db.getAllFrom('translationsV2');
      const jobsAfter = await getJobs();

      expect(thesauriAfter).toEqual(thesauriBefore);
      expect(translationsAfter).toEqual(translationsBefore);
      expect(jobsAfter).toEqual(jobsBefore);
    });

    it('should not allow updating a thesaurus name to an existing name', async () => {
      const { sut } = createSut();

      const thesauri = await getThesauri();
      const thesaurusBefore = thesauri.find((t: any) => t.name === 'Countries')! as any;
      const translationsBefore = await testingEnvironment.db.getAllFrom('translationsV2');
      const jobsBefore = await getJobs();

      await expect(
        sut.execute({
          id: factory.id('countries').toString(),
          name: 'Fruits',
          values: thesaurusBefore.values,
        })
      ).rejects.toEqual(new ThesaurusNameAlreadyExistsError('Fruits'));

      const thesauriAfter = (await getThesauri()).find((t: any) => t.name === 'Countries')! as any;
      const translationsAfter = await testingEnvironment.db.getAllFrom('translationsV2');
      const jobsAfter = await getJobs();

      expect(thesauriAfter).toEqual(thesaurusBefore);
      expect(translationsAfter).toEqual(translationsBefore);
      expect(jobsAfter).toEqual(jobsBefore);
    });
  });
});
