/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class UsernameExists extends ApplicationError<{ username: string }> {
  constructor(username: string) {
    super({
      code: 'user.duplicated_user',
      template: 'The username "{username}" already exists',
      params: { username },
    });
  }
}

class EmailInUse extends ApplicationError<{ email: string }> {
  constructor(email: string) {
    super({
      code: 'user.duplicated_email',
      template: 'The email "{email}" already exists',
      params: { email },
    });
  }
}

class IsDeleteOfPublicUser extends ApplicationError {
  constructor() {
    super({ code: 'user.delete_system_user', template: 'Cannot delete system users' });
  }
}

class IsDeletingSelf extends ApplicationError {
  constructor() {
    super({ code: 'user.delete_self', template: 'Users cannot delete themselves' });
  }
}

class IsDeleteOfLastUser extends ApplicationError {
  constructor() {
    super({ code: 'user.last_user', template: 'Cannot delete last remaining user' });
  }
}

/** A tenant must always keep an admin, or nobody can manage its users again. */
class IsRemovingLastAdmin extends ApplicationError {
  constructor() {
    super({ code: 'user.last_admin', template: 'Cannot remove the last remaining admin' });
  }
}

class UserNotFound extends ApplicationError<{ id: string }> {
  constructor(id: string) {
    super({ code: 'user.not_found', template: 'User {id} not found', params: { id } });
  }
}

class UpdateUserError extends ApplicationError {
  constructor({ code, template }: { code: string; template: string }) {
    super({ code, template });
  }

  static ofSystemUser() {
    return new UpdateUserError({
      code: 'user.update.system_user',
      template: 'Cannot modify system user',
    });
  }

  static ofOwnRole() {
    return new UpdateUserError({
      code: 'user.update.own_role',
      template: 'Cannot change own role',
    });
  }
}

class InvalidUnlockCode extends ApplicationError {
  constructor() {
    super({ code: 'user.invalid_unlock_code', template: 'Invalid username or unlock code' });
  }
}

class RecoveryKeyNotFound extends ApplicationError {
  constructor() {
    super({ code: 'user.recovery_key_not_found', template: 'Recovery key not found' });
  }
}

class TwoFactorAlreadyEnabled extends ApplicationError {
  constructor() {
    super({
      code: 'user.two_factor_already_enabled',
      template: 'Two-factor authentication is already enabled',
    });
  }
}

class TwoFactorTokenInvalid extends ApplicationError {
  constructor() {
    super({ code: 'user.two_factor_token_invalid', template: 'Two-factor authentication failed.' });
  }
}

class TwoFactorTokenRequired extends ApplicationError {
  constructor() {
    super({
      code: 'user.two_factor_token_required',
      template: 'Two-step verification token required',
    });
  }
}

class InvalidCredentials extends ApplicationError {
  constructor() {
    super({ code: 'user.invalid_credentials', template: 'Invalid username or password' });
  }
}

/**
 * Indistinguishable from `InvalidCredentials` on the wire, code included: it is only thrown when the
 * password is right, so telling them apart would let an attacker keep guessing after the lock.
 */
class AccountLocked extends ApplicationError {
  constructor() {
    super({ code: 'user.invalid_credentials', template: 'Invalid username or password' });
  }
}

export {
  UsernameExists,
  EmailInUse,
  IsDeleteOfPublicUser,
  IsDeletingSelf,
  IsDeleteOfLastUser,
  IsRemovingLastAdmin,
  UserNotFound,
  UpdateUserError,
  InvalidUnlockCode,
  RecoveryKeyNotFound,
  TwoFactorAlreadyEnabled,
  TwoFactorTokenInvalid,
  TwoFactorTokenRequired,
  InvalidCredentials,
  AccountLocked,
};
