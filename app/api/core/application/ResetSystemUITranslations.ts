import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { LanguageNotInstalled } from '../domain/translation/errors.js';
import { AbstractUseCase } from '../libs/UseCase.js';
import { SystemUITranslationsService } from './translation/SystemUITranslationsService.js';

type Input = { locale: LanguageISO6391 };

type Deps = { systemUITranslations: SystemUITranslationsService };

class ResetSystemUITranslationsUseCase extends AbstractUseCase<Input, void, Deps> {
  async execute({ locale }: Input): Promise<void> {
    const defaults = await this.deps.systemUITranslations.getDefaults(locale);
    if (!defaults.has(locale)) {
      throw new LanguageNotInstalled(locale);
    }

    await this.transactionManager.run(async () =>
      this.deps.systemUITranslations.applyDefaults(locale, defaults)
    );
  }
}

export { ResetSystemUITranslationsUseCase };
export type { Input as ResetSystemUITranslationsInput };
