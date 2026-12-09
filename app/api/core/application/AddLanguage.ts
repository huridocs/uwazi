/* eslint-disable no-await-in-loop */
import { LanguageISO6391, LanguageSchema } from '#shared/types/commonTypes.js';
import { TranslationsDataSource } from '#api/core/application/contracts/TranslationsDataSource.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { SystemUITranslationsService } from '#api/core/application/translation/SystemUITranslationsService.js';
import { LanguageAddedEvent } from '#api/core/domain/language/events/LanguageAddedEvent.js';
import { SettingsChangedEvent } from '#api/core/domain/settings/events/SettingsChangedEvent.js';
import { SettingsDiff } from '#api/core/domain/settings/SettingsDiff.js';
import { AbstractUseCase } from '../libs/UseCase.js';

type Input = {
  languages: LanguageSchema[];
};

type Output = LanguageSchema[];

type Deps = {
  settingsDS: SettingsDataSource;
  translationsDS: TranslationsDataSource;
  systemUITranslations: SystemUITranslationsService;
};

class AddLanguageUseCase extends AbstractUseCase<Input, Output, Deps> {
  async execute({ languages }: Input): Promise<Output> {
    const settings = await this.deps.settingsDS.get();
    const before = settings.toState();
    const defaultLanguage = settings.defaultLanguageKey();
    const newLanguages = languages.filter(language => settings.addLanguage(language));

    if (newLanguages.length === 0) return [];

    newLanguages.forEach(language => {
      settings.setLanguageInstalling(language.key, true);
    });

    await this.transactionManager.run(async () => {
      await this.deps.settingsDS.update(settings);
      for (const language of newLanguages) {
        await this.deps.translationsDS.cloneForLanguage(defaultLanguage, language.key);
        await this.eventEmitter.emit(
          new LanguageAddedEvent({
            language: language.key,
            defaultLanguage,
            userId: this.actorId,
          })
        );
      }

      await this.dispatcher.cloneLanguageEntities({
        pairs: newLanguages.map(language => ({ from: defaultLanguage, to: language.key })),
      });
      await this.eventEmitter.emit(
        new SettingsChangedEvent({ changes: SettingsDiff.between(before, settings.toState()) })
      );
    });

    for (const language of newLanguages) {
      await this.applyPredefinedTranslations(language.key);
    }

    return newLanguages;
  }

  private async applyPredefinedTranslations(locale: LanguageISO6391): Promise<void> {
    if (!(await this.deps.systemUITranslations.hasDefaults(locale))) return;

    const defaults = await this.deps.systemUITranslations.getDefaults(locale);
    await this.transactionManager.run(async () =>
      this.deps.systemUITranslations.applyDefaults(locale, defaults)
    );
  }
}

export { AddLanguageUseCase };
export type { Input as AddLanguageUseCaseInput };
