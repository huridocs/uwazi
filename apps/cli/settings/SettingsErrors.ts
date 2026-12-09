import { SettingsVersionConflict } from '#api/core/application/settings/SettingsVersionConflict.js';
import type { ErrorCategoryMappings } from '../errors/ErrorMapper.js';

/** Categories of the errors the settings commands share. */
class SettingsErrors {
  static readonly categories: ErrorCategoryMappings = [[SettingsVersionConflict, 'conflict']];
}

export { SettingsErrors };
