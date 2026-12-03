import { ApplicationError } from '#errors';

class UsernameExists extends ApplicationError<{ username: string }> {
  constructor(username: string, cause?: unknown) {
    super({
      code: 'user.duplicated_user',
      template: 'The username "{username}" already exists',
      params: { username },
      cause,
    });
  }
}

class IsRemovingLastAdmin extends ApplicationError {
  constructor() {
    super({ code: 'user.last_admin', template: 'Cannot remove the last remaining admin' });
  }
}

describe('ApplicationError', () => {
  it('should expose its code, template and params', () => {
    const error = new UsernameExists('joao');

    expect(error.code).toBe('user.duplicated_user');
    expect(error.template).toBe('The username "{username}" already exists');
    expect(error.params).toEqual({ username: 'joao' });
  });

  it('should build its message from the template and params', () => {
    expect(new UsernameExists('joao').message).toBe('The username "joao" already exists');
  });

  it('should default params to empty and use the template as message', () => {
    const error = new IsRemovingLastAdmin();

    expect(error.params).toEqual({});
    expect(error.message).toBe('Cannot remove the last remaining admin');
  });

  it('should be named after its class and be an instance of it', () => {
    const error = new UsernameExists('joao');

    expect(error.name).toBe('UsernameExists');
    expect(error).toBeInstanceOf(UsernameExists);
    expect(error).toBeInstanceOf(ApplicationError);
    expect(error).toBeInstanceOf(Error);
  });

  it('should keep the cause', () => {
    const cause = new Error('duplicate key');

    expect(new UsernameExists('joao', cause).cause).toBe(cause);
  });
});
