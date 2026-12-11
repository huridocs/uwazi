import type { ErrorCategoryMappings } from '../../errors/ErrorMapper.js';
import { CutoverIncomplete } from './CutoverIncomplete.js';

/** Categories of the errors the cutover command can fail with. */
class MigrationErrors {
  static readonly categories: ErrorCategoryMappings = [[CutoverIncomplete, 'unexpected']];
}

export { MigrationErrors };
