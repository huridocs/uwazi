import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { MapErrors } from '#api/core/infrastructure/express/decorators/MapErrors.js';
import { GetOcrStatusFactory } from '../factories/GetOcrStatusFactory.js';
import { GetOcrStatusResponse } from './GetOcrStatusResponse.js';
import { OcrErrorStatuses } from './OcrErrorStatuses.js';
import { OcrStatusWireMapper } from './OcrStatusWireMapper.js';

const RequestSchema = z.object({ params: z.object({ filename: z.string().min(1) }) });

class OcrStatusController extends AbstractController {
  @MapErrors(OcrErrorStatuses.mappings)
  protected async handle(): Promise<void> {
    const {
      params: { filename },
    } = RequestSchema.parse(this.request);

    const status = await GetOcrStatusFactory.default().execute({ filename });
    const response: GetOcrStatusResponse = OcrStatusWireMapper.toWire(status);
    this.jsonResponse(response);
  }
}

export { OcrStatusController };
