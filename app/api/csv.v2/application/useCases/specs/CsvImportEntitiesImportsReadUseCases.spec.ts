/* eslint-disable max-statements */
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import {
  CsvImportDomain,
  CsvImportStatus,
  ThesauriValuesCreation,
} from '../../../domain/CsvImport.js';
import { CsvImportRowError, RowErrorCode } from '../../../domain/CsvImportRowError.js';
import { CSVImportEntitiesFactories } from '../../../infrastructure/factories/CSVImportEntitiesFactories.js';
import { UserRole } from '#shared/types/userSchema.js';
import {
  applyCsvJobBackendFlags,
  clearCsvStores,
  csvJobBackendConfigs,
  itWithContext,
} from '../../../specs/csvBackendTest.js';

const admin = { id: 'admin-user', role: UserRole.ADMIN };

describe('CsvImportEntities imports read use cases (integration)', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
    await testingEnvironment.setTenant(undefined, 'csvV2-reads');
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(csvJobBackendConfigs)('$name', ({ postgresCore }) => {
    beforeEach(async () => {
      applyCsvJobBackendFlags(postgresCore);
      await clearCsvStores();
    });

    itWithContext('should list rows including status and original uploaded filename', async () => {
      const csvImportEntitiesImportsDS = CSVImportEntitiesFactories.CSVImportDSDefault();
      const listUseCase = CSVImportEntitiesFactories.listCsvImportEntitiesImportsUseCaseDefault();
      const f = getFixturesFactory();

      const one = CsvImportDomain.withStatus(
        CsvImportDomain.create({
          id: f.idString('list-one'),
          templateId: 'template-a',
          file: { originalName: 'first.csv', mimeType: 'text/csv', size: 11 },
          createdBy: f.idString('user-one'),
          thesauriValuesCreation: ThesauriValuesCreation.Allowed,
        }),
        CsvImportStatus.Queued
      );

      const two = CsvImportDomain.withStatus(
        CsvImportDomain.create({
          id: f.idString('list-two'),
          templateId: 'template-b',
          file: { originalName: 'second.zip', mimeType: 'application/zip', size: 22 },
          createdBy: f.idString('user-two'),
          thesauriValuesCreation: ThesauriValuesCreation.Allowed,
        }),
        CsvImportStatus.ExtractingFiles
      );

      await csvImportEntitiesImportsDS.insert(one);
      await csvImportEntitiesImportsDS.insert(two);

      const result = await listUseCase.execute({ requester: admin });

      expect(result.rows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: one.id,
            status: CsvImportStatus.Queued,
            file: expect.objectContaining({ originalName: 'first.csv' }),
          }),
          expect.objectContaining({
            id: two.id,
            status: CsvImportStatus.ExtractingFiles,
            file: expect.objectContaining({ originalName: 'second.zip' }),
          }),
        ])
      );
    });

    itWithContext('should list failure issues so the import page can explain them', async () => {
      const csvImportEntitiesImportsDS = CSVImportEntitiesFactories.CSVImportDSDefault();
      const listUseCase = CSVImportEntitiesFactories.listCsvImportEntitiesImportsUseCaseDefault();
      const f = getFixturesFactory();
      const issueMessage = 'Property "title" uses languages, but is missing columns for: fr.';

      const failed = CsvImportDomain.withFailure(
        CsvImportDomain.withStatus(
          CsvImportDomain.create({
            id: f.idString('list-failed'),
            templateId: 'template-a',
            file: { originalName: 'broken.csv', mimeType: 'text/csv', size: 11 },
            createdBy: f.idString('user-failed'),
            thesauriValuesCreation: ThesauriValuesCreation.Allowed,
          }),
          CsvImportStatus.Failed
        ),
        {
          message: 'Header validation failed',
          retryable: false,
          at: 1,
          stage: 'preflight:preparation:headers',
          code: 'HEADER_VALIDATION_FAILED',
          issues: [
            {
              reason: 'MissingLanguageColumn',
              message: issueMessage,
              property: 'title',
              columns: ['fr'],
            },
          ],
        }
      );

      await csvImportEntitiesImportsDS.insert(failed);

      const result = await listUseCase.execute({ requester: admin });
      const row = result.rows.find(item => item.id === failed.id);

      expect(row?.failure).toEqual(
        expect.objectContaining({
          message: 'Header validation failed',
          code: 'HEADER_VALIDATION_FAILED',
          issues: [
            expect.objectContaining({
              reason: 'MissingLanguageColumn',
              message: issueMessage,
              property: 'title',
              columns: ['fr'],
            }),
          ],
        })
      );
    });

    itWithContext('should return the raw import object for details', async () => {
      const csvImportEntitiesImportsDS = CSVImportEntitiesFactories.CSVImportDSDefault();
      const getUseCase = CSVImportEntitiesFactories.getCsvImportEntitiesImportUseCaseDefault();
      const f = getFixturesFactory();

      const csvImport = CsvImportDomain.withStatus(
        CsvImportDomain.withExtraction(
          CsvImportDomain.create({
            id: f.idString('detail-one'),
            templateId: 'template-detail',
            file: { originalName: 'detail.csv', mimeType: 'text/csv', size: 33 },
            createdBy: f.idString('user-detail'),
            thesauriValuesCreation: ThesauriValuesCreation.Allowed,
          }),
          {
            sourceType: 'csv',
            originalUploadSizeBytes: 33,
            extractedFilesCount: 1,
            files: [{ filename: 'detail.csv', sizeBytes: 33 }],
          }
        ),
        CsvImportStatus.ExtractingFilesDone
      );

      await csvImportEntitiesImportsDS.insert(csvImport);

      const result = await getUseCase.execute({ id: csvImport.id, requester: admin });

      expect(result).toEqual(
        expect.objectContaining({
          id: csvImport.id,
          status: CsvImportStatus.ExtractingFilesDone,
          file: expect.objectContaining({ originalName: 'detail.csv' }),
          extraction: expect.objectContaining({
            sourceType: 'csv',
            originalUploadSizeBytes: 33,
            extractedFilesCount: 1,
          }),
        })
      );
    });

    itWithContext(
      'should return rowErrors array in import details from csv_import_row_errors',
      async () => {
        const csvImportEntitiesImportsDS = CSVImportEntitiesFactories.CSVImportDSDefault();
        const rowErrorsDS = CSVImportEntitiesFactories.CSVImportRowErrorsDSDefault();
        const getUseCase = CSVImportEntitiesFactories.getCsvImportEntitiesImportUseCaseDefault();
        const f = getFixturesFactory();

        const csvImport = CsvImportDomain.withStatus(
          CsvImportDomain.withRowErrors(
            CsvImportDomain.create({
              id: f.idString('detail-with-errors'),
              templateId: 'template-detail-errors',
              file: { originalName: 'detail-errors.csv', mimeType: 'text/csv', size: 44 },
              createdBy: f.idString('user-detail-errors'),
              thesauriValuesCreation: ThesauriValuesCreation.Allowed,
            }),
            {
              failedRows: 1,
              reportPath: 'csv-imports/detail-with-errors/reports/failed_rows.csv',
            }
          ),
          CsvImportStatus.ImportEntitiesDone
        );

        await csvImportEntitiesImportsDS.insert(csvImport);
        await rowErrorsDS.insertMany([
          CsvImportRowError.create({
            id: f.idString('error-1'),
            importId: csvImport.id,
            rowIndex: 2,
            message: 'Relationship value could not be resolved to an existing entity.',
            code: RowErrorCode.RelationshipNotFound,
            property: 'rel_any',
            rawValue: 'Unknown Related',
            details: {
              unresolved: [
                { token: 'Unknown Related', reason: 'not_found', scope: 'any-template' },
              ],
            },
          }),
        ]);

        const result = await getUseCase.execute({ id: csvImport.id, requester: admin });

        expect(result).toEqual(
          expect.objectContaining({
            id: csvImport.id,
            rowErrorsSummary: expect.objectContaining({
              failedRows: 1,
              reportPath: 'csv-imports/detail-with-errors/reports/failed_rows.csv',
            }),
            rowErrors: [
              expect.objectContaining({
                importId: csvImport.id,
                rowIndex: 2,
                code: RowErrorCode.RelationshipNotFound,
                property: 'rel_any',
                rawValue: 'Unknown Related',
              }),
            ],
          })
        );
      }
    );

    describe('whether the requester can manage each import', () => {
      const f = getFixturesFactory();
      const editorId = f.idString('managing-editor');
      const insertImport = async (id: string, createdBy: string) =>
        CSVImportEntitiesFactories.CSVImportDSDefault().insert(
          CsvImportDomain.create({
            id,
            templateId: 'template-a',
            file: { originalName: 'a.csv', mimeType: 'text/csv', size: 1 },
            createdBy,
            thesauriValuesCreation: ThesauriValuesCreation.Rejected,
          })
        );

      itWithContext('should tell an editor which imports in the list are theirs', async () => {
        await insertImport(f.idString('editors-import'), editorId);
        await insertImport(f.idString('admins-import'), f.idString('some-admin'));

        const { rows } =
          await CSVImportEntitiesFactories.listCsvImportEntitiesImportsUseCaseDefault().execute({
            requester: { id: editorId, role: UserRole.EDITOR },
          });

        expect(rows.map(({ id, canManage }) => ({ id, canManage }))).toEqual(
          expect.arrayContaining([
            { id: f.idString('editors-import'), canManage: true },
            { id: f.idString('admins-import'), canManage: false },
          ])
        );
      });

      itWithContext('should tell an editor whether a single import is theirs', async () => {
        await insertImport(f.idString('admins-import'), f.idString('some-admin'));
        const getUseCase = CSVImportEntitiesFactories.getCsvImportEntitiesImportUseCaseDefault();

        const asEditor = await getUseCase.execute({
          id: f.idString('admins-import'),
          requester: { id: editorId, role: UserRole.EDITOR },
        });
        const asAdmin = await getUseCase.execute({
          id: f.idString('admins-import'),
          requester: admin,
        });

        expect(asEditor.canManage).toBe(false);
        expect(asAdmin.canManage).toBe(true);
      });
    });
  });
});
