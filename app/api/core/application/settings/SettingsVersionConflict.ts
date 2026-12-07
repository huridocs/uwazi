import { ApplicationError } from '#errors';

/** CLI only. @untranslated */
class SettingsVersionConflict extends ApplicationError<{ expected: number }> {
  constructor(expected: number) {
    super({
      code: 'settings.version_conflict',
      template: 'Settings changed since version {expected}: read them again and retry',
      params: { expected },
    });
  }
}

export { SettingsVersionConflict };
