import { ApplicationError } from '#errors';
import {
  InvalidCredentials,
  AccountLocked,
  UsernameExists,
  EmailInUse,
  UserNotFound,
  IsDeleteOfPublicUser,
  IsDeletingSelf,
  IsDeleteOfLastUser,
  UpdateUserError,
} from '../errors.js';

describe('user errors', () => {
  it('should create InvalidCredentials', () => {
    const error = new InvalidCredentials();

    expect(error).toBeInstanceOf(ApplicationError);
    expect(error).toBeInstanceOf(InvalidCredentials);
    expect(error.message).toBe('Invalid username or password');
    expect(error.code).toBe('user.invalid_credentials');
  });

  it('should create AccountLocked', () => {
    const error = new AccountLocked();

    expect(error).toBeInstanceOf(ApplicationError);
    expect(error).toBeInstanceOf(AccountLocked);
    expect(error.message).toBe('Invalid username or password');
    expect(error.code).toBe('user.invalid_credentials');
  });

  it.each([
    {
      error: new UsernameExists('bob'),
      code: 'user.duplicated_user',
      message: 'The username "bob" already exists',
      params: { username: 'bob' },
    },
    {
      error: new EmailInUse('bob@test.com'),
      code: 'user.duplicated_email',
      message: 'The email "bob@test.com" already exists',
      params: { email: 'bob@test.com' },
    },
    {
      error: new UserNotFound('an-id'),
      code: 'user.not_found',
      message: 'User an-id not found',
      params: { id: 'an-id' },
    },
    {
      error: new IsDeleteOfPublicUser(),
      code: 'user.delete_system_user',
      message: 'Cannot delete system users',
      params: {},
    },
    {
      error: new IsDeletingSelf(),
      code: 'user.delete_self',
      message: 'Users cannot delete themselves',
      params: {},
    },
    {
      error: new IsDeleteOfLastUser(),
      code: 'user.last_user',
      message: 'Cannot delete last remaining user',
      params: {},
    },
    {
      error: UpdateUserError.ofSystemUser(),
      code: 'user.update.system_user',
      message: 'Cannot modify system user',
      params: {},
    },
    {
      error: UpdateUserError.ofOwnRole(),
      code: 'user.update.own_role',
      message: 'Cannot change own role',
      params: {},
    },
  ])('should describe $error.name ($message)', ({ error, code, message, params }) => {
    expect(error).toBeInstanceOf(ApplicationError);
    expect(error).toMatchObject({ code, message, params });
  });
});
