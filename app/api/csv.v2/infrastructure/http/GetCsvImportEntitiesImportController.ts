import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { MapErrors } from '#api/core/infrastructure/express/decorators/MapErrors.js';
import { CsvImportDoesNotExistError } from '../../domain/csvImporErrors.js';
import { CSVImportEntitiesFactories } from '../factories/CSVImportEntitiesFactories.js';

const ParamsSchema = z.object({
  id: z.string(),
});

export class GetCsvImportEntitiesImportController extends AbstractController {
  @MapErrors([[CsvImportDoesNotExistError, 404]])
  protected async handle(): Promise<void> {
    const { id } = ParamsSchema.parse(this.request.params || {});
    const useCase = CSVImportEntitiesFactories.getCsvImportEntitiesImportUseCaseDefault();
    const response = await useCase.execute({
      id,
      requester: { id: this.user._id, role: this.user.role },
    });
    this.jsonResponse(response);
  }
}
