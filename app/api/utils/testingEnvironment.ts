/* eslint-disable max-lines */
/* eslint-disable max-statements */
// eslint-disable-next-line no-restricted-imports
import { copyFile } from 'fs/promises';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';

import { Db, ObjectId } from 'mongodb';
import {
  cleanupTestUploadedPaths,
  createDirIfNotExists,
  setupTestUploadedPaths,
} from '#api/files/index.js';
import { FileType } from '#api/migrations/migrations/172-files_detect_and_assign_mimetype/types.js';
import { ExecutionContext, ExecutionContextDeps } from '#api/core/libs/ExecutionContext.js';
import { EventEmitterFactory } from '#api/core/libs/eventEmitter/EventEmitterFactory.js';
import { IdGeneratorFactory } from '#api/core/infrastructure/factories/IdGeneratorFactory.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { TelemetryCollector } from '#api/core/libs/logger/TelemetryCollector.js';
import { transactionManagerFactories } from '#api/core/libs/transactionManagerFactories.js';
import { DefaultTestingQueueAdapter } from '#api/core/libs/queue/configuration/factories.js';
import { appContext } from '#api/utils/AppContext.js';
import { elasticTesting } from '#api/utils/elastic_testing.js';
import { testingDB, DBFixture } from '#api/utils/testing_db.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { UserInContextMockFactory } from '#api/utils/testingUserInContext.js';
import { testingPG } from '#api/utils/testing_pg.js';
import type { PGFixture } from '#api/utils/testing_pg.js';
import { User } from '#api/users.v2/model/User.js';
import { UserSchema } from '#shared/types/userType.js';
import { ObjectUtils } from '#api/common.v2/utils/Object.js';
import { JobsDispatcherFactory } from '#api/core/infrastructure/factories/JobsDispatcherFactory.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { Settings } from '#api/core/domain/settings/Settings.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { PostgresEntityMapper } from '#api/core/infrastructure/postgresql/entity/PostgresEntityMapper.js';
import type { EntityRow } from '#api/core/infrastructure/postgresql/entity/PostgresEntityRow.js';
import type { PgDataMigration } from '#api/core/infrastructure/postgresql/PgDataMigration.js';
import { PostgresSettingsMapper } from '#api/core/infrastructure/postgresql/settings/PostgresSettingsMapper.js';
import { Settings as SettingsType } from '#shared/types/settingsType.js';
import {
  IXExtractorsMigrationConfig,
  IXModelsMigrationConfig,
  IXSuggestionsMigrationConfig,
  PageLocalesMigrationConfig,
  PageMigrationConfig,
  SegmentationsMigrationConfig,
  OcrRecordsMigrationConfig,
  DatavizMigrationConfig,
  DatavizSnapshotsMigrationConfig,
} from '#api/core/infrastructure/postgresql/migrations/configs/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let appContextGetMock: jest.SpyInstance<unknown, [key: string], any>;
let appContextSetMock: jest.SpyInstance<unknown, [key: string, value: unknown], any>;

const ENTITY_POSTGRES_DEFAULTS = {
  published: false,
  creationDate: 0,
  editDate: 0,
  template: '',
};

const sanitizeEntityForPostgres = (entity: Record<string, unknown>) => {
  const cleaned = ObjectUtils.sanitize(entity, [
    '__v',
    'obsoleteMetadata',
    'public',
    'mongoLanguage',
  ]);
  return { ...ENTITY_POSTGRES_DEFAULTS, ...cleaned };
};

// `mimetype` and `type` are NOT NULL in 003-create_files_table.sql, but `factory.file` sets
// neither, and plain `factory.file` fixtures carry no `type`.
const FILE_POSTGRES_DEFAULTS = {
  mimetype: 'application/pdf',
  type: 'document',
};

const sanitizeFileForPostgres = (file: Record<string, unknown>) => ({
  ...FILE_POSTGRES_DEFAULTS,
  ...file,
});

// `password` and `using2fa` are NOT NULL in 009-create-users-table.sql but optional in
// Mongo fixtures. The password sentinel is deliberately not a hash: a fixture that omits
// a password must never accidentally satisfy a password comparison.
const USER_POSTGRES_DEFAULTS = {
  password: 'unset-in-fixture',
  using2fa: false,
};

const sanitizeUserForPostgres = (user: Record<string, unknown>) => ({
  ...USER_POSTGRES_DEFAULTS,
  ...user,
});

// Mongo stores members as [{ refId }]; Postgres stores a JSONB array of id strings.
const sanitizeUserGroupForPostgres = (group: Record<string, unknown>) => ({
  ...group,
  members: ((group.members as ({ refId: string } | string)[] | undefined) ?? []).map(member =>
    typeof member === 'string' ? member : member.refId
  ),
});

const sanitizeTranslationForPostgres = (translation: Record<string, unknown>) => {
  const context = (translation.context ?? {}) as {
    id?: string;
    type?: string;
    label?: string;
  };
  return {
    _id: translation._id,
    language: translation.language,
    key: translation.key,
    value: translation.value ?? '',
    context_id: context.id,
    context_type: context.type,
    context_label: context.label,
  };
};

const sanitizeSettingsForPostgres = (settings: Record<string, unknown>) =>
  PostgresSettingsMapper.toRow(settings as SettingsType);

const toPostgresId = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  return value instanceof ObjectId ? value.toHexString() : String(value);
};

const toPostgresJsonb = (value: unknown): unknown | null => {
  if (value === undefined || value === null) return null;
  return typeof value === 'object' ? value : JSON.stringify(value);
};

const sanitizeUpdateLogForPostgres = (log: Record<string, unknown>) => ({
  id: String(log.mongoId),
  namespace: log.namespace,
  timestamp: Number(log.timestamp),
  deleted: Boolean(log.deleted),
});

const sanitizeConnectionForPostgres = (connection: Record<string, unknown>) => ({
  _id: toPostgresId(connection._id),
  entity: connection.entity ?? null,
  hub: toPostgresId(connection.hub),
  template: toPostgresId(connection.template),
  file: toPostgresId(connection.file),
  metadata: connection.metadata ?? {},
  reference: connection.reference ?? null,
  sharedId: toPostgresId(connection.sharedId),
  filename: connection.filename ?? null,
  range: toPostgresJsonb(connection.range),
});

const sanitizePXExtractorForPostgres = (extractor: Record<string, unknown>) => ({
  _id: toPostgresId(extractor._id),
  sourceTemplateId: toPostgresId(extractor.sourceTemplateId),
  targetTemplateId: toPostgresId(extractor.targetTemplateId),
  paragraphNumberPropertyId: toPostgresId(extractor.paragraphNumberPropertyId),
  paragraphPropertyId: toPostgresId(extractor.paragraphPropertyId),
  sourceRelationshipTypeId: toPostgresId(extractor.sourceRelationshipTypeId),
  targetRelationshipTypeId: toPostgresId(extractor.targetRelationshipTypeId),
});

const sanitizePXEntityStatusForPostgres = (status: Record<string, unknown>) => ({
  _id: toPostgresId(status._id),
  entitySharedId: status.entitySharedId,
  extractorId: toPostgresId(status.extractorId),
  status: status.status,
});

// A mongo pages document holds its locales nested; in postgres they are their own table.
const PG_FANOUT_BY_MONGO_COLLECTION: Record<
  string,
  { table: string; mapRows: (doc: Record<string, unknown>) => Record<string, unknown>[] }
> = {
  pages: { table: 'page_locales', mapRows: PageLocalesMigrationConfig.mapRows },
};

const PG_SANITIZER_BY_MONGO_COLLECTION: Record<
  string,
  (row: Record<string, unknown>) => Record<string, unknown>
> = {
  entities: sanitizeEntityForPostgres,
  files: sanitizeFileForPostgres,
  users: sanitizeUserForPostgres,
  usergroups: sanitizeUserGroupForPostgres,
  translationsV2: sanitizeTranslationForPostgres,
  settings: sanitizeSettingsForPostgres,
  connections: sanitizeConnectionForPostgres,
  px_extractors: sanitizePXExtractorForPostgres,
  px_entities_status: sanitizePXEntityStatusForPostgres,
  pages: PageMigrationConfig.mapDocument,
  ixextractors: IXExtractorsMigrationConfig.mapDocument,
  ixmodels: IXModelsMigrationConfig.mapDocument,
  ixsuggestions: IXSuggestionsMigrationConfig.mapDocument,
  segmentations: SegmentationsMigrationConfig.mapDocument,
  ocr_records: OcrRecordsMigrationConfig.mapDocument,
  updatelogs: sanitizeUpdateLogForPostgres,
  dataviz: DatavizMigrationConfig.mapDocument,
  dataviz_snapshots: DatavizSnapshotsMigrationConfig.mapDocument,
};

const MIRRORED_COLLECTIONS = [
  'dictionaries',
  'templates',
  'files',
  'entities',
  'relationtypes',
  'pages',
  'captchas',
  'users',
  'usergroups',
  'translationsV2',
  'ixextractors',
  'ixmodels',
  'ixsuggestions',
  'settings',
  'connections',
  'segmentations',
  'ocr_records',
  'updatelogs',
  'px_extractors',
  'px_entities_status',
  'dataviz',
  'dataviz_snapshots',
];

const PG_TABLE_BY_MONGO_COLLECTION: Record<string, string> = {
  dictionaries: 'thesauri',
  relationtypes: 'relationship_types',
  translationsV2: 'translations',
  ixextractors: 'ix_extractors',
  ixmodels: 'ix_models',
  ixsuggestions: 'ix_suggestions',
};

type JobsBackend = { postgresCore: boolean; mongoDb?: Db };

type SetUpOptions = {
  elasticIndex?: string | boolean;
  postgres?: boolean;
  postgresMirror?: string[];
};

const testingEnvironment = {
  elasticIndex: '',
  uploadSubPath: '',
  pgEnabled: false,
  postgresMirror: undefined as string[] | undefined,
  userInContextMockFactory: new UserInContextMockFactory(),

  async setUp(fixtures?: DBFixture, options?: string | boolean | SetUpOptions) {
    const { elasticIndex, postgres, postgresMirror } =
      options === undefined || typeof options === 'string' || typeof options === 'boolean'
        ? { elasticIndex: options, postgres: false, postgresMirror: undefined }
        : options;
    this.postgresMirror = postgresMirror;

    if (!elasticIndex) {
      this.elasticIndex = '';
    }
    await this.setTenant();
    this.setPermissions();
    this.setFakeContext();
    // Connect Postgres before mirroring fixtures: setFixtures mirrors to Postgres only
    // when pgEnabled is true, so the first setUp(fixtures, { postgres: true }) would
    // otherwise silently skip the mirror.
    if (postgres && !this.pgEnabled) {
      await testingPG.connect();
      this.pgEnabled = true;
    }
    await this.setFixtures(fixtures);
    await this.setElastic(elasticIndex);
  },

  testingFilesPath(fileName: string) {
    return path.join(__dirname, `../files/specs/testing_files/${fileName}`);
  },

  async setupTenantTmpPaths(files: FileType[]) {
    const basePath = `/tmp/uwazi_upload_route${Date.now()}`;
    const uploadsPath = path.join(basePath, 'uploads');
    const customUploadsPath = path.join(basePath, 'customUploads');
    const segmentation = path.join(uploadsPath, 'segmentation');
    await createDirIfNotExists(uploadsPath);
    await createDirIfNotExists(segmentation);
    await createDirIfNotExists(customUploadsPath);

    const paths = {
      uploadedDocuments: uploadsPath,
      attachments: uploadsPath,
      customUploads: customUploadsPath,
      activityLogs: uploadsPath,
    };

    await files.reduce(async (prev, file) => {
      await prev;
      if (file.filename) {
        try {
          await copyFile(
            this.testingFilesPath(file.filename),
            path.join(file.type === 'custom' ? customUploadsPath : uploadsPath, file.filename)
          );
        } catch (e) {
          if (!e.message.match(/ENOENT/)) {
            throw e;
          }
        }
      }
    }, Promise.resolve());
    testingTenants.changeCurrentTenant(paths);
  },

  async setTenant(name?: string, subPath = '') {
    testingTenants.mockCurrentTenant({
      name: name || testingDB.dbName || 'defaultDB',
      dbName: testingDB.dbName || name || 'defaultDB',
      indexName: 'index',
      domain: '127.0.0.1',
    });
    await setupTestUploadedPaths(subPath);
    this.uploadSubPath = subPath;
  },

  async cleanupUploadPaths() {
    await cleanupTestUploadedPaths(this.uploadSubPath);
  },

  setFakeContext() {
    if (!jest.isMockFunction(appContext.get)) {
      const originalAppContextGet = appContext.get.bind(appContext);
      appContextGetMock = jest.spyOn(appContext, 'get').mockImplementation((key: string) => {
        if (
          key === 'mongoSession' ||
          key === 'fileOperations' ||
          key === 'reindexOperations' ||
          key === 'transactionManager'
        ) {
          return undefined;
        }
        return originalAppContextGet(key);
      });
      appContextSetMock = jest.spyOn(appContext, 'set').mockImplementation(() => {});
    }
  },

  unsetFakeContext() {
    if (jest.isMockFunction(appContext.get)) {
      appContextGetMock.mockRestore();
    }
    if (jest.isMockFunction(appContext.set)) {
      appContextSetMock.mockRestore();
    }
  },

  async setFixtures(fixtures?: DBFixture, pgFixtures?: PGFixture) {
    if (fixtures) {
      await testingDB.setupFixturesAndContext(fixtures);
    }
    if (pgFixtures && this.pgEnabled) {
      await testingPG.setFixtures(pgFixtures);
    }

    if (this.pgEnabled && fixtures) {
      await testingPG.setFixtures(
        Object.fromEntries(
          Object.entries(fixtures)
            .filter(([table]) => (this.postgresMirror ?? MIRRORED_COLLECTIONS).includes(table))
            .flatMap(([table, fixture]) => {
              const pgTable = PG_TABLE_BY_MONGO_COLLECTION[table] ?? table;
              const sanitizeForPostgres = PG_SANITIZER_BY_MONGO_COLLECTION[table];
              const fanOut = PG_FANOUT_BY_MONGO_COLLECTION[table];
              const docs: Record<string, unknown>[] = fixture.map((f: any) =>
                JSON.parse(JSON.stringify(ObjectUtils.sanitize(f, ['__v'])))
              );

              return [
                [
                  pgTable,
                  docs.map(doc => (sanitizeForPostgres ? sanitizeForPostgres(doc) : doc)),
                ] as [string, Record<string, unknown>[]],
                ...(fanOut
                  ? [
                      [fanOut.table, docs.flatMap(fanOut.mapRows)] as [
                        string,
                        Record<string, unknown>[],
                      ],
                    ]
                  : []),
              ];
            })
        )
      );
    }
  },

  async setElastic(elasticIndex?: string | boolean) {
    if (elasticIndex && !this.elasticIndex) {
      this.elasticIndex =
        elasticIndex === true
          ? `elasticsearch_test_index${process.pid}_${Date.now()}`
          : elasticIndex;
    }
    if (this.elasticIndex) {
      testingTenants.changeCurrentTenant({ indexName: this.elasticIndex });
      await elasticTesting.reindex();
    }
  },

  /**
   * @deprecated Use runWithContext instead, which includes tenant and actor in the ExecutionContext.
   */
  setPermissions(user?: UserSchema) {
    if (!user) {
      this.userInContextMockFactory.mockEditorUser();
    } else {
      this.userInContextMockFactory.mock(user);
    }
  },

  resetPermissions() {
    this.userInContextMockFactory.restore();
  },

  /**
   * Runs `fn` inside an ExecutionContext populated with test defaults.
   * Defaults: editor actor, tenant derived from testingDB, standard factory stubs.
   * Any field in `overrides` is deeply merged: `factories` keys are merged individually.
   */
  runWithContext<T>(
    fn: () => T,
    overrides?: Omit<Partial<ExecutionContextDeps>, 'factories'> & {
      factories?: Partial<ExecutionContextDeps['factories']>;
    }
  ): T {
    const tenant =
      testingTenants.current() ||
      (testingTenants.createTenant({
        name: testingDB.dbName || 'defaultDB',
        dbName: testingDB.dbName || 'defaultDB',
        indexName: 'index',
        domain: '127.0.0.1',
      }) as ReturnType<typeof testingTenants.createTenant> & { domain: string });

    const defaultActor = User.createFrom({
      _id: new ObjectId(),
      role: 'editor',
      groups: [],
      email: 'editor@test.com',
      username: 'editorUser',
    });

    const defaultFactories: ExecutionContextDeps['factories'] = {
      ...transactionManagerFactories(),
      eventEmitter: EventEmitterFactory.forTesting,
      jobsDispatcher: () => JobsDispatcherFactory.default(DefaultTestingQueueAdapter),
      idGenerator: IdGeneratorFactory.default,
      logger: LoggerFactory.default,
      telemetryCollector: () => new TelemetryCollector('test'),
    };

    const context: ExecutionContextDeps = {
      tenant: overrides?.tenant ?? tenant,
      actor: overrides?.actor ?? defaultActor,
      correlationId: overrides?.correlationId,
      sessionId: overrides?.sessionId,
      factories: { ...defaultFactories, ...overrides?.factories },
    };

    return ExecutionContext.run(context, fn);
  },

  setRequestId(requestId: string = '1234') {
    jest
      .spyOn(appContext, 'get')
      .mockImplementation(key => (key === 'requestId' ? requestId : null));
  },

  async tearDown() {
    if (this.elasticIndex) {
      try {
        await elasticTesting.deleteIndex(this.elasticIndex);
        this.elasticIndex = '';
      } catch (error) {
        console.warn(`Failed to cleanup Elasticsearch index ${this.elasticIndex}:`, error.message);
      }
    }
    if (this.pgEnabled) {
      await testingPG.disconnect();
      this.pgEnabled = false;
    }
    this.postgresMirror = undefined;
    await testingDB.disconnect();
  },

  db: {
    async getAllFrom(collectionName: string): Promise<any[]> {
      if (testingEnvironment.pgEnabled && testingTenants.current().featureFlags?.postgresCore) {
        if (collectionName === 'entities') {
          const rows = await testingPG.getAllFrom<EntityRow>('entities');
          return rows.map(row => PostgresEntityMapper.toEntityDBO(row));
        }
        if (['files', 'templates', 'thesauri'].includes(collectionName)) {
          return testingPG.getAllFrom(collectionName);
        }
        if (collectionName === 'updatelogs') {
          const rows = await testingPG.getAllFrom<Record<string, unknown>>('updatelogs');
          return rows.map(row => ({
            mongoId: new ObjectId(String(row.id)),
            namespace: row.namespace,
            timestamp: Number(row.timestamp),
            deleted: Boolean(row.deleted),
          }));
        }
        if (collectionName === 'connections') {
          const rows = await testingPG.getAllFrom<Record<string, unknown>>('connections');
          return rows.map(row => ({
            ...row,
            ...(row._id ? { _id: new ObjectId(String(row._id)) } : {}),
            ...(row.hub ? { hub: new ObjectId(String(row.hub)) } : {}),
            ...(row.template ? { template: new ObjectId(String(row.template)) } : {}),
            ...(row.sharedId ? { sharedId: new ObjectId(String(row.sharedId)) } : {}),
          }));
        }
        if (collectionName === 'px_extractors') {
          const rows = await testingPG.getAllFrom<Record<string, unknown>>('px_extractors');
          return rows.map(({ tenant_id: _tenantId, ...rest }) => rest);
        }
        if (collectionName === 'px_entities_status') {
          const rows = await testingPG.getAllFrom<Record<string, unknown>>('px_entities_status');
          return rows.map(({ tenant_id: _tenantId, ...rest }) => rest);
        }
        if (collectionName === 'translationsV2') {
          const rows = await testingPG.getAllFrom<Record<string, unknown>>('translations');
          return rows.map(row => ({
            _id: row._id ? new ObjectId(String(row._id)) : undefined,
            key: row.key,
            value: row.value,
            language: row.language,
            context: {
              id: row.context_id,
              type: row.context_type,
              label: row.context_label,
            },
          }));
        }
      }
      if (!testingDB.mongodb) {
        throw new Error('Testing mongodb not connected');
      }
      return testingDB.mongodb.collection(collectionName).find().toArray();
    },

    getCollection(collectionName: string) {
      return testingDB.mongodb?.collection(collectionName);
    },
  },

  /**
   * Dispatched jobs, in the backend a tenant's postgresCore flag sends them to: Postgres when it
   * is on, Mongo otherwise. Reading only that backend makes a job dispatched to the wrong one fail
   * the test. Pass `mongoDb` when the jobs went through the shared database (production
   * dispatchers) instead of the testing adapter's tenant database.
   */
  jobs: {
    async getAll({ postgresCore, mongoDb }: JobsBackend): Promise<any[]> {
      if (postgresCore) {
        if (!testingEnvironment.pgEnabled) {
          throw new Error('Postgres jobs requested, but the spec did not set up Postgres');
        }
        return testingPG.getAllFrom('jobs');
      }
      const db = mongoDb ?? testingDB.mongodb;
      if (!db) throw new Error('Testing mongodb not connected');
      return db.collection('jobs').find().toArray();
    },

    /** Seeds jobs in that backend. Postgres rows take the Mongo `_id` as their `id`. */
    async insert(jobs: Record<string, any>[], { postgresCore }: JobsBackend): Promise<void> {
      if (!postgresCore) {
        await testingDB.mongodb!.collection('jobs').insertMany(jobs);
        return;
      }
      await Promise.all(
        jobs.map(async ({ _id, params, options, ...job }) => {
          const row: Record<string, unknown> = {
            ...job,
            id: String(_id),
            params: JSON.stringify(params ?? {}),
            options: JSON.stringify(options),
          };
          const columns = Object.keys(row);
          await testingPG.pool!.query(
            `INSERT INTO jobs (${columns.map(column => `"${column}"`).join(', ')})
             VALUES (${columns.map((_column, index) => `$${index + 1}`).join(', ')})`,
            Object.values(row)
          );
        })
      );
    },

    /** Clears both backends, so nothing leaks between a suite's Mongo and Postgres variants. */
    async clear(mongoDb?: Db): Promise<void> {
      const db = mongoDb ?? testingDB.mongodb;
      if (!db) throw new Error('Testing mongodb not connected');
      await db.collection('jobs').deleteMany({});
      if (testingEnvironment.pgEnabled) {
        await testingPG.clear(['jobs']);
      }
    },
  },

  pg: {
    async getAllFrom<T extends Record<string, unknown> = Record<string, unknown>>(
      table: string
    ): Promise<T[]> {
      return testingPG.getAllFrom<T>(table);
    },

    get pool() {
      return testingPG.pool;
    },

    /** Admin connection config for the per-test database. */
    get config() {
      return testingPG.config;
    },

    /** Runs a data migration on the per-test database the way PgMigrator does. */
    async runDataMigration(migration: PgDataMigration, tenantIds: string[]) {
      return testingPG.runDataMigration(migration, tenantIds);
    },
  },
};

function settingsDataSourceWithContext(create: () => SettingsDataSource): SettingsDataSource {
  return new Proxy({} as SettingsDataSource, {
    get(_target, property) {
      if (property === 'then' || typeof property === 'symbol') {
        return undefined;
      }

      return async (...args: unknown[]) =>
        testingEnvironment.runWithContext(async () => {
          const dataSource = create();
          const member = dataSource[property as keyof SettingsDataSource];
          if (typeof member !== 'function') {
            return member;
          }
          return (member as (...methodArgs: unknown[]) => unknown).call(dataSource, ...args);
        });
    },
  });
}

const SettingsDSWithContext = {
  default(overrides?: Parameters<typeof SettingsDataSourceFactory.default>[0]) {
    return settingsDataSourceWithContext(() => SettingsDataSourceFactory.default(overrides));
  },
  cached(overrides?: Parameters<typeof SettingsDataSourceFactory.cached>[0]) {
    return settingsDataSourceWithContext(() => SettingsDataSourceFactory.cached(overrides));
  },
};

const mutatePersistedSettings = async (mutate: (settings: Settings) => void) => {
  const dataSource = SettingsDSWithContext.default();
  const settings = await dataSource.get();
  mutate(settings);
  await dataSource.update(settings);
};

export { testingEnvironment, SettingsDSWithContext, mutatePersistedSettings };
