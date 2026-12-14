import { ObjectId } from 'mongodb';
import { TransactionManagerFactory } from '#api/core/infrastructure/factories/TransactionManagerFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingPG } from '#api/utils/testing_pg.js';
import { CsvImportDoesNotExistError } from '../../domain/csvImporErrors.js';
import {
  CsvImportDomain,
  CsvImportStatus,
  ThesauriValuesCreation,
} from '../../domain/CsvImport.js';
import { CSVImportEntitiesFactories } from '../../infrastructure/factories/CSVImportEntitiesFactories.js';
import { applyCsvBackendFlags, csvBackendConfigs } from '../../specs/csvBackendTest.js';

const IMPORT_A = '507f1f77bcf86cd799439061';
const IMPORT_B = '507f1f77bcf86cd799439062';

const anImport = (id: string, createdAt: number) =>
  CsvImportDomain.from({
    id,
    templateId: 'template',
    file: { originalName: 'a.csv', mimeType: 'text/csv', size: 1 },
    status: CsvImportStatus.Queued,
    createdBy: 'user',
    createdAt,
    updatedAt: createdAt,
  });

const storedThesauriValuesCreation = async (id: string, postgresCore: boolean) => {
  if (postgresCore) {
    const { rows } = await testingPG.pool!.query(
      `SELECT "thesauri_values_creation" FROM csv_imports WHERE "_id" = $1`,
      [id]
    );
    return rows[0]?.thesauri_values_creation;
  }
  const doc = await testingEnvironment.db.getCollection('csv_imports')!.findOne({
    _id: new ObjectId(id),
  });
  return doc?.thesauriValuesCreation;
};

const insertLegacyImport = async (id: string, postgresCore: boolean) => {
  if (postgresCore) {
    await testingPG.pool!.query(
      `INSERT INTO csv_imports
         ("_id", "tenant_id", "template_id", "status", "created_by", "created_at", "updated_at", "file")
       VALUES ($1, $2, 'template', 'queued', 'user', 1, 1, '{"originalName": "a.csv", "mimeType": "text/csv", "size": 1}')`,
      [id, testingPG.currentTenantId()]
    );
    return;
  }
  await testingEnvironment.db.getCollection('csv_imports')!.insertOne({
    _id: new ObjectId(id),
    templateId: 'template',
    status: 'queued',
    createdBy: 'user',
    createdAt: 1,
    updatedAt: 1,
    file: { originalName: 'a.csv', mimeType: 'text/csv', size: 1 },
  });
};

const storedStatus = async (id: string, postgresCore: boolean) => {
  if (postgresCore) {
    const { rows } = await testingPG.pool!.query(
      `SELECT "status" FROM csv_imports WHERE "_id" = $1`,
      [id]
    );
    return rows[0]?.status;
  }
  const doc = await testingEnvironment.db.getCollection('csv_imports')!.findOne({
    _id: new ObjectId(id),
  });
  return doc?.status;
};

describe('CsvImportsDataSource', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(csvBackendConfigs)('$name', ({ postgresCore }) => {
    beforeEach(async () => {
      await testingEnvironment.setUp({}, { postgres: true });
      applyCsvBackendFlags(postgresCore);
      if (postgresCore) {
        await testingPG.clear(['csv_imports']);
      }
    });

    const sut = () =>
      testingEnvironment.runWithContext(() =>
        CSVImportEntitiesFactories.CSVImportDSDefault(TransactionManagerFactory.default())
      );

    it('should persist domain id as _id in the selected store and list newest first', async () => {
      const ds = sut();
      await ds.insert(anImport(IMPORT_A, 1));
      await ds.insert(anImport(IMPORT_B, 2));

      expect(await storedStatus(IMPORT_A, postgresCore)).toBe(CsvImportStatus.Queued);
      expect((await ds.getAll()).map(doc => doc.id)).toEqual([IMPORT_B, IMPORT_A]);
      expect((await ds.getById(IMPORT_A)).getDataOrThrow().id).toBe(IMPORT_A);
      expect((await ds.getById('507f1f77bcf86cd799439099')).getError()).toBeInstanceOf(
        CsvImportDoesNotExistError
      );
    });

    it('should store whether the import may create thesauri values', async () => {
      const ds = sut();
      await ds.insert(
        CsvImportDomain.create({
          id: IMPORT_A,
          templateId: 'template',
          file: { originalName: 'a.csv', mimeType: 'text/csv', size: 1 },
          createdBy: 'user',
          thesauriValuesCreation: ThesauriValuesCreation.Rejected,
        })
      );

      expect(await storedThesauriValuesCreation(IMPORT_A, postgresCore)).toBe('rejected');
      expect((await ds.getById(IMPORT_A)).getDataOrThrow().thesauriValuesCreation).toBe(
        ThesauriValuesCreation.Rejected
      );
    });

    it('should read imports stored before the rule existed as allowing thesauri values', async () => {
      await insertLegacyImport(IMPORT_A, postgresCore);

      expect((await sut().getById(IMPORT_A)).getDataOrThrow().thesauriValuesCreation).toBe(
        ThesauriValuesCreation.Allowed
      );
    });

    const seedCancelCases = async (ds: ReturnType<typeof sut>) => {
      const active = CsvImportDomain.withStatus(
        anImport(IMPORT_A, 1),
        CsvImportStatus.ImportEntities
      );
      const done = CsvImportDomain.withStatus(anImport(IMPORT_B, 2), CsvImportStatus.Completed);
      await ds.insert(active);
      await ds.insert(done);
      return { active, done };
    };

    it('should cancel non-terminal imports and keep cancelled status on update', async () => {
      const ds = sut();
      const { active } = await seedCancelCases(ds);

      await ds.cancel(IMPORT_A);
      await ds.cancel(IMPORT_B);

      expect(await storedStatus(IMPORT_A, postgresCore)).toBe(CsvImportStatus.Cancelled);
      expect(await storedStatus(IMPORT_B, postgresCore)).toBe(CsvImportStatus.Completed);
      expect(await ds.isCancelled(IMPORT_A)).toBe(true);
      expect(await ds.isCancelled(IMPORT_B)).toBe(false);

      await ds.update(CsvImportDomain.withStatus(active, CsvImportStatus.ImportEntitiesDone));
      expect(await storedStatus(IMPORT_A, postgresCore)).toBe(CsvImportStatus.Cancelled);
    });
  });
});
