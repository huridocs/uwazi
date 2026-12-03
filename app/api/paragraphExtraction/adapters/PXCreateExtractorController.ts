import { z } from 'zod';
import {
  AbstractController,
  Dependencies,
} from '#api/common.v2/infrastructure/AbstractController.js';
import { PXCreateExtractorFactory } from '../infrastructure/PXCreateExtractorFactory.js';
import { MapErrors } from '#api/core/infrastructure/express/decorators/MapErrors.js';
import { PXValidationError } from '../domain/PXValidationError.js';

const RequestSchema = z.object({
  targetTemplateId: z.string({ message: 'You should provide a target template' }),
  sourceTemplateId: z.string({ message: 'You should provide a source template' }),
  paragraphPropertyId: z.string(),
  paragraphNumberPropertyId: z.string(),
  sourceRelationshipTypeId: z.string(),
  targetRelationshipTypeId: z.string(),
});

type RequestBodySchema = z.infer<typeof RequestSchema>;

interface ResponseBody {
  extractorId: string;
}

type ControllerDependencies = Dependencies<RequestBodySchema>;

class PXCreateExtractorController extends AbstractController<RequestBodySchema> {
  constructor(dependencies: ControllerDependencies) {
    super(dependencies);
  }

  @MapErrors([[PXValidationError, 422]])
  protected async handle(): Promise<void> {
    const dto: RequestBodySchema = RequestSchema.parse(this.request.body);

    const useCase = await PXCreateExtractorFactory.createDefault();

    const output = await useCase.execute(dto);

    const response: ResponseBody = {
      extractorId: output.id,
    };

    this.jsonResponse(response);
  }
}

export { PXCreateExtractorController };
