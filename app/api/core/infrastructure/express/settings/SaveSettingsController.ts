import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { SaveSettingsUseCaseFactory } from '#api/core/infrastructure/factories/SaveSettingsUseCaseFactory.js';
import { SaveSettingsUseCase } from '#api/core/application/SaveSettings.js';
import { SettingsQueryServiceFactory } from '#api/core/infrastructure/factories/SettingsQueryServiceFactory.js';

class SaveSettingsController extends AbstractController {
  /**
   * The settings screens send back the whole document they loaded, `version` included. Checking it
   * is for tools that opt in (the CLI): here the last save still wins, so it is dropped.
   */
  protected async handle(): Promise<void> {
    const { version: _version, ...body } = this.request.body ?? {};
    const input = SaveSettingsUseCase.InputSchema.parse(body);
    await SaveSettingsUseCaseFactory.default().execute(input);
    const payload = await SettingsQueryServiceFactory.default().get();
    this.response.json(payload);
  }
}

export { SaveSettingsController };
