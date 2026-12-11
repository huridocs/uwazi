import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import {
  LanguageNotInstalled,
  PredefinedTranslationKeyNotFound,
} from '#api/core/domain/translation/errors.js';
import { SystemUITranslationDefaultQueryServiceFactory } from '#api/core/infrastructure/factories/SystemUITranslationDefaultQueryServiceFactory.js';
import { UITranslationNotAvailable } from '#api/i18n/defaultTranslations.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { MapErrors } from '../decorators/MapErrors.js';

class GetSystemUITranslationDefaultController extends AbstractController {
  @MapErrors([
    [UITranslationNotAvailable, 422],
    [LanguageNotInstalled, 422],
    [PredefinedTranslationKeyNotFound, 422],
  ])
  protected async handle(): Promise<void> {
    const { locale, key } = this.request.query as { locale: LanguageISO6391; key: string };

    const result = await SystemUITranslationDefaultQueryServiceFactory.default().execute({
      locale,
      key,
    });

    this.response.json(result);
  }
}

export { GetSystemUITranslationDefaultController };
