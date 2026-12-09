import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { TemplatesQueryServiceFactory } from '#api/core/infrastructure/factories/TemplatesQueryServiceFactory.js';
import { IdSchema } from '#api/core/libs/Id.js';

const RequestSchema = z.object({ id: IdSchema });

class GetTemplateByIdController extends AbstractController {
  protected async handle(): Promise<void> {
    const { id } = RequestSchema.parse(this.request.params);

    const template = await TemplatesQueryServiceFactory.default().findById(id);
    if (!template) {
      this.notFound('Template not found');
      return;
    }

    this.response.json(template);
  }
}

export { GetTemplateByIdController };
