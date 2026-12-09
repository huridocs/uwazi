import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { LanguageNotInstalled } from '#api/core/domain/translation/errors.js';
import { ResetSystemUITranslationsUseCaseFactory } from '#api/core/infrastructure/factories/ResetSystemUITranslationsUseCaseFactory.js';
import { TranslationsQueryServiceFactory } from '#api/core/infrastructure/factories/TranslationsQueryServiceFactory.js';
import { UITranslationNotAvailable } from '#api/i18n/defaultTranslations.js';
import { MapErrors } from '../decorators/MapErrors.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';

class PopulateTranslationsController extends AbstractController {
  @MapErrors([
    [UITranslationNotAvailable, 422],
    [LanguageNotInstalled, 422],
  ])
  protected async handle(): Promise<void> {
    const { locale } = this.request.body as { locale: LanguageISO6391 };

    await ResetSystemUITranslationsUseCaseFactory.default().execute({ locale });

    // Stable contract: bare array (not `{ rows }`), matching historical populate response.
    this.response.json(await TranslationsQueryServiceFactory.default().getLegacy({ locale }));
  }
}

export { PopulateTranslationsController };
