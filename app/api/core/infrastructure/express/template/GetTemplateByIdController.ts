import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { TemplatesQueryServiceFactory } from '#api/core/infrastructure/factories/TemplatesQueryServiceFactory.js';
import { IdSchema } from '#api/core/libs/Id.js';
import type { Template } from '#shared/contracts/Template.js';
import { TemplateWireMapper } from './TemplateWireMapper.js';

const RequestSchema = z.object({ id: IdSchema });

type ResponseDto = Template;

class GetTemplateByIdController extends AbstractController {
  protected async handle(): Promise<void> {
    const { id } = RequestSchema.parse(this.request.params);

    const template = await TemplatesQueryServiceFactory.default().findById(id);
    if (!template) {
      this.notFound('Template not found');
      return;
    }

    const response: ResponseDto = TemplateWireMapper.toWire(template);

    this.response.json(response);
  }
}

export { GetTemplateByIdController };
