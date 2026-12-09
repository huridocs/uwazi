import { z } from 'zod';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { EntitiesQueryServiceFactory } from '#api/core/infrastructure/factories/EntitiesQueryServiceFactory.js';
import { IdSchema } from '#api/core/libs/Id.js';

const RequestSchema = z.object({ templateId: IdSchema.optional() }).strict();

/** The count for one template when its id is passed, every template's count otherwise. */
type ResponseDto = number | Record<string, number>;

class CountEntitiesByTemplateController extends AbstractController {
  protected async handle(): Promise<void> {
    const { templateId } = RequestSchema.parse(this.request.query);
    const counts = EntitiesQueryServiceFactory.default(this.user);

    const response: ResponseDto = templateId
      ? await counts.countByTemplate({ templateId })
      : await counts.countByTemplates();

    this.response.json(response);
  }
}

export { CountEntitiesByTemplateController };
