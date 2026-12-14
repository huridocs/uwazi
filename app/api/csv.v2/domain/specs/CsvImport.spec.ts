import { CsvImportDomain, CsvImportStatus, ThesauriValuesCreation } from '../CsvImport.js';

const file = { originalName: 'a.csv', mimeType: 'text/csv', size: 1 };

describe('CsvImport', () => {
  describe('thesauri values creation', () => {
    it.each([ThesauriValuesCreation.Allowed, ThesauriValuesCreation.Rejected])(
      'should keep "%s" from creation through every later change',
      thesauriValuesCreation => {
        const csvImport = CsvImportDomain.create({
          id: 'import-1',
          templateId: 'template-1',
          file,
          createdBy: 'user-1',
          thesauriValuesCreation,
        })
          .withStatus(CsvImportStatus.ImportEntities)
          .withStorage('csv-imports/import-1/a.csv');

        expect(csvImport.thesauriValuesCreation).toBe(thesauriValuesCreation);
        expect(csvImport.toObject().thesauriValuesCreation).toBe(thesauriValuesCreation);
      }
    );

    it('should allow creating thesauri values on imports stored before the rule existed', () => {
      const csvImport = CsvImportDomain.from({
        id: 'import-1',
        templateId: 'template-1',
        file,
        status: CsvImportStatus.Queued,
        createdBy: 'user-1',
        createdAt: 1,
        updatedAt: 1,
      });

      expect(csvImport.thesauriValuesCreation).toBe(ThesauriValuesCreation.Allowed);
    });
  });
});
