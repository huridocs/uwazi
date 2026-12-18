import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingPG } from '#api/utils/testing_pg.js';
import { V1WebSocketsWrapper } from '#api/core/infrastructure/services/V1WebSocketsWrapper.js';
import { UserRole } from '#shared/types/userSchema.js';
import { ObjectId } from 'mongodb';
import { CsvImportFailedRowsCsvDoesNotExistError } from '../../../domain/csvImporErrors.js';
import { CSVImportEntitiesFactories } from '../../../infrastructure/factories/CSVImportEntitiesFactories.js';
import { CsvImportNotManageableError } from '../../services/CsvImportNotManageableError.js';
import { CancelCsvImportEntitiesImportUseCase } from '../CancelCsvImportEntitiesImportUseCase.js';
import {
  applyCsvJobBackendFlags,
  clearCsvStores,
  csvJobBackendConfigs,
  itWithContext,
} from '../../../specs/csvBackendTest.js';

const f = getFixturesFactory();
const IMPORT_ID = f.idString('managed-import');
const OWNER = f.idString('import-owner');
const OTHER_EDITOR = f.idString('other-editor');
const ADMIN = f.idString('admin');

const insertRunningImport = async (postgresCore: boolean) => {
  const record = {
    templateId: 'template',
    status: 'import:entities',
    createdBy: OWNER,
    createdAt: 1,
    updatedAt: 1,
    file: { originalName: 'a.csv', mimeType: 'text/csv', size: 1 },
  };
  if (postgresCore) {
    await testingPG.pool!.query(
      `INSERT INTO csv_imports
         ("_id", "tenant_id", "template_id", "status", "created_by", "created_at", "updated_at", "file")
       VALUES ($1, $2, $3, $4, $5, 1, 1, $6)`,
      [
        IMPORT_ID,
        testingPG.currentTenantId(),
        record.templateId,
        record.status,
        record.createdBy,
        JSON.stringify(record.file),
      ]
    );
    return;
  }
  await testingEnvironment.db
    .getCollection('csv_imports')!
    .insertOne({ _id: new ObjectId(IMPORT_ID), ...record });
};

const storedStatus = async (postgresCore: boolean) => {
  if (postgresCore) {
    const { rows } = await testingPG.pool!.query(
      `SELECT "status" FROM csv_imports WHERE "_id" = $1`,
      [IMPORT_ID]
    );
    return rows[0]?.status;
  }
  const doc = await testingEnvironment.db
    .getCollection('csv_imports')!
    .findOne({ _id: new ObjectId(IMPORT_ID) });
  return doc?.status;
};

const cancelUseCase = () =>
  new CancelCsvImportEntitiesImportUseCase({
    csvImportEntitiesImportsDS: CSVImportEntitiesFactories.CSVImportDSDefault(),
    sockets: {
      emitToTenantAdmins: jest.fn(),
      emitToTenantAdminsAndEditors: jest.fn(),
    } as unknown as V1WebSocketsWrapper,
  });

describe('Managing a CSV import', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(csvJobBackendConfigs)('$name', ({ postgresCore }) => {
    beforeEach(async () => {
      applyCsvJobBackendFlags(postgresCore);
      await clearCsvStores();
      await insertRunningImport(postgresCore);
    });

    describe('cancel', () => {
      itWithContext(
        'should not let an editor cancel an import started by someone else',
        async () => {
          await expect(
            cancelUseCase().execute({
              id: IMPORT_ID,
              requester: { id: OTHER_EDITOR, role: UserRole.EDITOR },
            })
          ).rejects.toThrow(CsvImportNotManageableError);

          expect(await storedStatus(postgresCore)).toBe('import:entities');
        }
      );

      it.each([
        { requester: { id: OWNER, role: UserRole.EDITOR }, who: 'the editor who started it' },
        { requester: { id: ADMIN, role: UserRole.ADMIN }, who: 'an admin' },
      ])('should let $who cancel it', async ({ requester }) => {
        await testingEnvironment.runWithContext(async () => {
          const result = await cancelUseCase().execute({ id: IMPORT_ID, requester });

          expect(result.cancelled).toBe(true);
          expect(await storedStatus(postgresCore)).toBe('cancelled');
        });
      });
    });

    describe('download failed rows', () => {
      const download = async (requester: { id: string; role: `${UserRole}` }) =>
        CSVImportEntitiesFactories.downloadCsvImportFailedRowsCsvUseCaseDefault().execute({
          id: IMPORT_ID,
          requester,
        });

      itWithContext(
        'should not let an editor download the failed rows of an import started by someone else',
        async () => {
          await expect(download({ id: OTHER_EDITOR, role: UserRole.EDITOR })).rejects.toThrow(
            CsvImportNotManageableError
          );
        }
      );

      it.each([
        { requester: { id: OWNER, role: UserRole.EDITOR }, who: 'the editor who started it' },
        { requester: { id: ADMIN, role: UserRole.ADMIN }, who: 'an admin' },
      ])('should let $who reach the failed rows report', async ({ requester }) => {
        await testingEnvironment.runWithContext(async () => {
          await expect(download(requester)).rejects.toThrow(
            CsvImportFailedRowsCsvDoesNotExistError
          );
        });
      });
    });
  });
});
