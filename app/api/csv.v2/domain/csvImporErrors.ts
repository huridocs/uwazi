// eslint-disable-next-line max-classes-per-file
import { ApplicationError } from '#errors';

export class CsvImportDoesNotExistError extends ApplicationError<{ importId: string }> {
  constructor(importId: string) {
    super({
      code: 'csv.import.csv_import_does_not_exist_error',
      template: 'The CSV Import with Id "{importId}" was not found.',
      params: { importId },
    });
  }
}

export class CsvImportFailedRowsCsvDoesNotExistError extends ApplicationError<{
  importId: string;
}> {
  constructor(importId: string) {
    super({
      code: 'csv.import.csv_import_failed_rows_csv_does_not_exist_error',
      template: 'The CSV Import with Id "{importId}" does not have a failed rows CSV report.',
      params: { importId },
    });
  }
}
