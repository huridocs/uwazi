import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { AvailableLanguagesQueryServiceFactory } from '#api/core/infrastructure/factories/AvailableLanguagesQueryServiceFactory.js';

class GetLanguagesController extends AbstractController {
  protected async handle(): Promise<void> {
    const languages = await AvailableLanguagesQueryServiceFactory.default().execute();
    this.response.json(languages);
  }
}

export { GetLanguagesController };
