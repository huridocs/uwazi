import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { MapErrors } from '#api/core/infrastructure/express/decorators/MapErrors.js';
import { RequestOcrFactory } from '../factories/RequestOcrFactory.js';
import { OcrErrorStatuses } from './OcrErrorStatuses.js';

const RequestSchema = z.object({ params: z.object({ filename: z.string().min(1) }) });

class RequestOcrController extends AbstractController {
  @MapErrors(OcrErrorStatuses.mappings)
  protected async handle(): Promise<void> {
    const {
      params: { filename },
    } = RequestSchema.parse(this.request);

    await RequestOcrFactory.default().execute({ filename });
    this.ok();
  }
}

export { RequestOcrController };
