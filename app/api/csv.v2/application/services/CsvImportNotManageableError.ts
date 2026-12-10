import { ApplicationError } from '#errors';

class CsvImportNotManageableError extends ApplicationError<{ importId: string }> {
  constructor(importId: string) {
    super({
      code: 'csv.import.csv_import_not_manageable_error',
      template:
        'You can only manage the CSV imports you started. Import "{importId}" is not yours.',
      params: { importId },
    });
  }
}

export { CsvImportNotManageableError };
