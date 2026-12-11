import { z } from 'zod';
import { pipeline } from 'stream/promises';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { MapErrors } from '#api/core/infrastructure/express/decorators/MapErrors.js';
import {
  CsvImportDoesNotExistError,
  CsvImportFailedRowsCsvDoesNotExistError,
} from '../../domain/csvImporErrors.js';
import { CSVImportEntitiesFactories } from '../factories/CSVImportEntitiesFactories.js';
import { CsvImportNotManageableError } from '../../application/services/CsvImportNotManageableError.js';

const ParamsSchema = z.object({
  id: z.string(),
});

export class DownloadCsvImportFailedRowsCsvController extends AbstractController {
  private setDownloadHeaders(filename: string) {
    this.response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`
    );
    this.response.setHeader('Content-Type', 'text/csv; charset=UTF-8');
  }

  @MapErrors([
    [CsvImportDoesNotExistError, 404],
    [CsvImportFailedRowsCsvDoesNotExistError, 404],
    [CsvImportNotManageableError, 403],
  ])
  protected async handle(): Promise<void> {
    const { id } = ParamsSchema.parse(this.request.params || {});
    const useCase = CSVImportEntitiesFactories.downloadCsvImportFailedRowsCsvUseCaseDefault();

    const { fileContents, filename } = await useCase.execute({
      id,
      requester: { id: this.user._id, role: this.user.role },
    });
    this.setDownloadHeaders(filename);
    await pipeline(fileContents.read(), this.response);
  }
}
