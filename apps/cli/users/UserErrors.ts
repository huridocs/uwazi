import { EmailInUse, UserNotFound, UsernameExists } from '#api/core/domain/user/errors.js';
import type { ErrorCategoryMappings } from '../errors/ErrorMapper.js';

/** Categories of the errors the users commands share. */
class UserErrors {
  static readonly categories: ErrorCategoryMappings = [
    [UserNotFound, 'not_found'],
    [UsernameExists, 'conflict'],
    [EmailInUse, 'conflict'],
  ];
}

export { UserErrors };
