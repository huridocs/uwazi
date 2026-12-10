import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { TemplatesQueryServiceFactory } from '#api/core/infrastructure/factories/TemplatesQueryServiceFactory.js';

class GetTemplatesController extends AbstractController {
  protected async handle(): Promise<void> {
    const rows = await TemplatesQueryServiceFactory.default().list();

    this.response.json({ rows });
  }
}

export { GetTemplatesController };
