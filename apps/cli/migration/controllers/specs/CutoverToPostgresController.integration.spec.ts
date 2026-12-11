/* eslint-disable max-lines, max-statements */
import { ObjectId } from 'mongodb';
import { config } from '#api/config.js';
import { DB } from '#api/odm/index.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { CutoverToPostgresController } from '../CutoverToPostgresController.js';

type TenantSpec = { name: string; dbName: string; marker: string };

const TENANTS: TenantSpec[] = [
  { name: 'cutover-integration-alpha', dbName: 'cutover_integration_alpha_db', marker: 'alpha' },
  { name: 'cutover-integration-beta', dbName: 'cutover_integration_beta_db', marker: 'beta' },
  { name: 'cutover-integration-gamma', dbName: 'cutover_integration_gamma_db', marker: 'gamma' },
];

const sharedDb = () => DB.mongodb_Db(config.SHARED_DB);
const tenantDb = (dbName: string) => DB.mongodb_Db(dbName);

/** One Postgres row per tenant is expected, except the locales a pages document fans out. */
const EXPECTED_ROWS: Record<string, number> = {
  thesauri: 1,
  templates: 1,
  files: 1,
  relationship_types: 1,
  users: 1,
  usergroups: 1,
  password_recoveries: 1,
  translations: 1,
  entities: 1,
  connections: 1,
  px_extractors: 1,
  px_entities_status: 1,
  ix_extractors: 1,
  ix_models: 1,
  ix_suggestions: 1,
  segmentations: 1,
  ocr_records: 1,
  settings: 1,
  dataviz: 1,
  dataviz_snapshots: 1,
  updatelogs: 1,
  syncs: 1,
  preserve_sync: 1,
  activitylogs: 1,
  pages: 1,
  page_locales: 2,
  page_releases: 1,
  csv_imports: 1,
  csv_import_rows: 1,
  csv_import_row_errors: 1,
  csv_import_thesauri_values: 1,
  csv_import_relationships_pending_values: 1,
  csv_import_relationships_values: 1,
};

const tenantDocument = ({ name, dbName }: TenantSpec) => ({
  name,
  dbName,
  indexName: `${name}_index`,
  uploadedDocuments: `${name}/documents`,
  attachments: `${name}/documents`,
  customUploads: `${name}/custom_uploads`,
  activityLogs: `${name}/log`,
  featureFlags: { postgresCore: false },
  maintenance: false,
});

type Refs = {
  thesaurusId: ObjectId;
  templateId: ObjectId;
  fileId: ObjectId;
  relationshipTypeId: ObjectId;
  userId: ObjectId;
  entityId: ObjectId;
  pxExtractorId: ObjectId;
  ixExtractorId: ObjectId;
  pageId: ObjectId;
  datavizId: ObjectId;
  csvImportId: ObjectId;
  updatelogMongoId: ObjectId;
};

/** Seeds one document per Mongo collection with data every migration config can copy. */
const seedTenant = async ({ name, dbName, marker }: TenantSpec): Promise<Refs> => {
  await sharedDb().collection('tenants').insertOne(tenantDocument({ name, dbName, marker }));

  const db = tenantDb(dbName);
  const oid = () => new ObjectId();

  const thesaurusId = oid();
  const templateId = oid();
  const fileId = oid();
  const relationshipTypeId = oid();
  const userId = oid();
  const entityId = oid();
  const entitySharedId = `shared-${marker}`;
  const pxExtractorId = oid();
  const ixExtractorId = oid();
  const pageId = oid();
  const datavizId = oid();
  const csvImportId = oid();
  const updatelogMongoId = oid();

  const docs: Record<string, Record<string, unknown>[]> = {
    dictionaries: [
      {
        _id: thesaurusId,
        name: `Countries-${marker}`,
        values: [{ id: 'v1', label: `Argentina-${marker}` }],
      },
    ],
    templates: [
      {
        _id: templateId,
        name: `Template-${marker}`,
        properties: [{ name: 'title', type: 'text' }],
        commonProperties: [],
      },
    ],
    files: [
      {
        _id: fileId,
        creationDate: 1000,
        filename: `file-${marker}.pdf`,
        mimetype: 'application/pdf',
        originalname: `file-${marker}.pdf`,
        size: 42,
        type: 'document',
      },
    ],
    relationtypes: [{ _id: relationshipTypeId, name: `relation-${marker}` }],
    connections: [
      {
        _id: oid(),
        entity: entitySharedId,
        hub: entityId,
        template: templateId,
        file: fileId,
        metadata: { type: 'r1' },
        reference: null,
        sharedId: `conn-${marker}`,
        filename: null,
        range: null,
      },
    ],
    users: [
      {
        _id: userId,
        username: `user-${marker}`,
        password: 'hashed',
        email: `user-${marker}@example.com`,
        role: 'admin',
      },
    ],
    usergroups: [{ _id: oid(), name: `group-${marker}`, members: [{ refId: userId }] }],
    passwordrecoveries: [{ _id: oid(), key: `key-${marker}`, user: userId, expiresAt: new Date() }],
    translationsV2: [
      {
        _id: oid(),
        language: 'en',
        key: `key-${marker}`,
        value: `value-${marker}`,
        context: { id: `ctx-${marker}`, type: 'Entity', label: 'Entity' },
      },
    ],
    entities: [
      {
        _id: entityId,
        sharedId: entitySharedId,
        language: 'en',
        title: `Entity-${marker}`,
        template: templateId,
        published: true,
        creationDate: 1,
        editDate: 1,
        metadata: {},
        permissions: [],
        user: userId,
      },
    ],
    px_extractors: [
      {
        _id: pxExtractorId,
        sourceTemplateId: templateId,
        targetTemplateId: templateId,
        paragraphNumberPropertyId: 'p1',
        paragraphPropertyId: 'p2',
        sourceRelationshipTypeId: relationshipTypeId,
        targetRelationshipTypeId: relationshipTypeId,
      },
    ],
    px_entities_status: [
      { _id: oid(), entitySharedId, extractorId: pxExtractorId, status: 'ready' },
    ],
    ixextractors: [
      {
        _id: ixExtractorId,
        name: `ix-${marker}`,
        property: 'prop',
        source: { url: 'http://example.com' },
        templates: [templateId],
      },
    ],
    ixmodels: [
      {
        _id: oid(),
        extractorId: ixExtractorId,
        creationDate: 1,
        status: 'ready',
        findingSuggestions: true,
      },
    ],
    ixsuggestions: [
      {
        _id: oid(),
        extractorId: ixExtractorId,
        entityId: entitySharedId,
        entityTemplate: `Template-${marker}`,
        entityTitle: `Entity-${marker}`,
        fileId,
        propertyName: 'title',
        language: 'en',
        suggestedValue: `sugg-${marker}`,
      },
    ],
    segmentations: [
      {
        _id: oid(),
        fileID: fileId,
        filename: `file-${marker}.pdf`,
        status: 'ready',
        segmentation: {
          page_width: 100,
          page_height: 200,
          paragraphs: [
            { page_number: 1, left: 0, top: 0, width: 10, height: 10, text: 'text', type: 'Text' },
          ],
        },
      },
    ],
    ocr_records: [
      {
        _id: oid(),
        sourceFile: fileId,
        resultFile: fileId,
        filename: `file-${marker}.pdf`,
        language: 'en',
        status: 'ready',
        lastUpdated: 123,
      },
    ],
    settings: [{ _id: oid(), site_name: `Site-${marker}` }],
    dataviz: [
      {
        _id: datavizId,
        name: `dv-${marker}`,
        query: { sources: [] },
        chart: { type: 'bar' },
        appearance: {},
        refresh: {},
        createdAt: 1,
        updatedAt: 2,
      },
    ],
    dataviz_snapshots: [
      { _id: oid(), datavizId, queryHash: `hash-${marker}`, payload: { p: 1 }, generatedAt: 3 },
    ],
    updatelogs: [
      { mongoId: updatelogMongoId, namespace: 'entities', timestamp: 456, deleted: false },
    ],
    syncs: [{ name: `sync-${marker}`, lastSyncs: { k: 1 }, consecutiveFailures: 0 }],
    preservesyncs: [{ token: `token-${marker}`, lastImport: 'last-import' }],
    activitylogs: [{ _id: oid(), method: 'GET', url: '/api', time: 789 }],
    pages: [
      {
        _id: pageId,
        sharedId: `page-${marker}`,
        creationDate: 1,
        entityView: false,
        markdownSupport: true,
        locales: {
          en: {
            title: `Page-${marker}`,
            draft: { content: 'content', script: 'script', css: 'css' },
          },
          es: { title: `Pagina-${marker}` },
        },
      },
    ],
    page_releases: [
      {
        _id: oid(),
        page: pageId,
        version: 1,
        release_message: 'release',
        user: userId,
        date: 1,
        en: { title: 'title', content: 'content', script: 'script', css: 'css' },
      },
    ],
    csv_imports: [
      {
        _id: csvImportId,
        templateId,
        status: 'ready',
        createdBy: userId,
        createdAt: 1,
        updatedAt: 2,
        file: { name: 'f.csv' },
      },
    ],
    csv_import_rows: [
      { _id: oid(), importId: csvImportId, rowIndex: 0, headers: ['a'], values: ['b'] },
    ],
    csv_import_row_errors: [
      {
        _id: oid(),
        importId: csvImportId,
        rowIndex: 1,
        message: 'message',
        code: 'code',
        createdAt: 1,
      },
    ],
    csv_import_thesauri_values: [
      { _id: oid(), importId: csvImportId, thesaurusId, entries: [], createdAt: 1 },
    ],
    csv_import_relationships_pending_values: [
      { _id: oid(), importId: csvImportId, templateId, titles: [], createdAt: 1 },
    ],
    csv_import_relationships_values: [
      { _id: oid(), importId: csvImportId, templateId, values: [], createdAt: 1 },
    ],
  };

  await Promise.all(
    Object.entries(docs).map(([collection, rows]) => db.collection(collection).insertMany(rows))
  );

  return {
    thesaurusId,
    templateId,
    fileId,
    relationshipTypeId,
    userId,
    entityId,
    pxExtractorId,
    ixExtractorId,
    pageId,
    datavizId,
    csvImportId,
    updatelogMongoId,
  };
};

const pgRows = async (table: string, tenant: string) => {
  const { rows } = await testingEnvironment.pg.pool!.query(
    `SELECT * FROM "${table}" WHERE "tenant_id" = $1`,
    [tenant]
  );
  return rows ?? [];
};

const JOB_NAMES = ['cutover-integration-job-tenant', 'cutover-integration-job-system'];

/** Seeds one tenant job and one system job in the shared database. */
const seedSharedJobs = async () => {
  await sharedDb()
    .collection('jobs')
    .insertMany([
      {
        _id: new ObjectId(),
        queue: 'background',
        name: JOB_NAMES[0],
        namespace: TENANTS[0].name,
        params: { entity: 'entity-1' },
        lockedUntil: 0,
        createdAt: 1600000000000,
        retryCount: 0,
        failed: false,
        options: { lockWindow: 1000, maxRetries: 3 },
      },
      {
        _id: new ObjectId(),
        queue: 'background',
        name: JOB_NAMES[1],
        namespace: 'system',
        params: { task: 'sync' },
        lockedUntil: 0,
        createdAt: 1600000000001,
        retryCount: 0,
        failed: false,
        options: { lockWindow: 1000, maxRetries: 3 },
      },
    ]);
};

const clearState = async () => {
  await Promise.all(
    TENANTS.map(async ({ name, dbName }) => {
      await sharedDb().collection('tenants').deleteOne({ name });
      await tenantDb(dbName)
        .dropDatabase()
        .catch(() => {});
    })
  );
  await sharedDb()
    .collection('jobs')
    .deleteMany({ name: { $in: JOB_NAMES } });
  await testingEnvironment.pg.pool!.query('DELETE FROM jobs WHERE name = ANY($1::text[])', [
    JOB_NAMES,
  ]);
};

/** Asserts one tenant's flag, registry row and per-collection row counts in Postgres. */
const verifyTenant = async (name: string) => {
  const tenant = await sharedDb().collection('tenants').findOne({ name });
  expect(tenant?.featureFlags?.postgresCore).toBe(true);
  expect(tenant?.maintenance).toBe(false);

  const { rows: registryRows } = await testingEnvironment.pg.pool!.query(
    'SELECT "featureFlags" FROM tenants WHERE name = $1',
    [name]
  );
  expect(registryRows[0]?.featureFlags).toEqual({ postgresCore: true });

  const entries = await Promise.all(
    Object.keys(EXPECTED_ROWS).map(
      async table => [table, (await pgRows(table, name)).length] as const
    )
  );
  expect(Object.fromEntries(entries)).toEqual(EXPECTED_ROWS);
};

describe('CutoverToPostgresController integration', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
    // The harness mocks tenants.current; the cutover reads the real registry, so undo that.
    testingTenants.restoreCurrentFn();
  });

  afterAll(async () => {
    await clearState();
    await testingEnvironment.tearDown();
  });

  beforeEach(clearState);

  it('copies three tenants and every collection into Postgres', async () => {
    const refs = await Promise.all(TENANTS.map(seedTenant));
    const refsByTenant = new Map(TENANTS.map((tenant, index) => [tenant.name, refs[index]]));
    await seedSharedJobs();

    const result = await CutoverToPostgresController.handle({ settleSeconds: 0 });

    // Every tenant cut over, none failed, each moving all 33 postgresCore collections.
    expect(result.failed).toEqual([]);
    expect(result.migrated.map(({ name }) => name).sort()).toEqual(
      TENANTS.map(({ name }) => name).sort()
    );
    for (const entry of result.migrated) {
      expect(entry.collectionsMigrated).toBe(Object.keys(EXPECTED_ROWS).length);
    }

    await Promise.all(TENANTS.map(({ name }) => verifyTenant(name)));

    // Shared jobs copied too, with tenant_id derived from the namespace.
    expect(result.jobs.copied).toBeGreaterThanOrEqual(JOB_NAMES.length);
    const { rows: jobRows } = await testingEnvironment.pg.pool!.query(
      'SELECT name, namespace, tenant_id, params FROM jobs WHERE name = ANY($1::text[]) ORDER BY name',
      [JOB_NAMES]
    );
    expect(jobRows).toHaveLength(JOB_NAMES.length);
    expect(jobRows[0]).toMatchObject({
      name: JOB_NAMES[1],
      namespace: 'system',
      tenant_id: null,
      params: { task: 'sync' },
    });
    expect(jobRows[1]).toMatchObject({
      name: JOB_NAMES[0],
      namespace: TENANTS[0].name,
      tenant_id: TENANTS[0].name,
      params: { entity: 'entity-1' },
    });

    // Spot-check the load-bearing transformations for one tenant.
    const [first] = TENANTS;
    const refsForFirst = refsByTenant.get(first.name)!;
    const { marker } = first;

    const [thesaurus] = await pgRows('thesauri', first.name);
    expect(thesaurus.name).toBe(`Countries-${marker}`);
    expect(thesaurus.values).toEqual([{ id: 'v1', label: `Argentina-${marker}` }]);

    const [usergroup] = await pgRows('usergroups', first.name);
    expect(usergroup.members).toEqual([refsForFirst.userId.toHexString()]);

    const [entity] = await pgRows('entities', first.name);
    expect(entity.title).toBe(`Entity-${marker}`);
    expect(entity.template).toBe(refsForFirst.templateId.toHexString());

    const locales = await pgRows('page_locales', first.name);
    expect(locales.map(({ language }) => language).sort()).toEqual(['en', 'es']);

    const [updatelog] = await pgRows('updatelogs', first.name);
    expect(updatelog.id).toBe(refsForFirst.updatelogMongoId.toHexString());
  });
});
