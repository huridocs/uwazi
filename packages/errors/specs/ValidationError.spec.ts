import { ValidationError } from '#errors';

describe('ValidationError', () => {
  it('should build each field error message from its template and params', () => {
    const error = new ValidationError([
      {
        pointer: '/metadata/date',
        code: 'invalid_date',
        template: 'must be a date ({format})',
        params: { format: 'YYYY-MM-DD' },
      },
      { pointer: '/title', code: 'required', template: 'is required' },
    ]);

    expect(error.errors).toEqual([
      {
        pointer: '/metadata/date',
        code: 'invalid_date',
        template: 'must be a date ({format})',
        params: { format: 'YYYY-MM-DD' },
        message: 'must be a date (YYYY-MM-DD)',
      },
      { pointer: '/title', code: 'required', template: 'is required', message: 'is required' },
    ]);
  });

  it('should keep the message the legacy request validation used', () => {
    const error = new ValidationError([]);

    expect(error.message).toBe('validation failed');
    expect(error.name).toBe('ValidationError');
    expect(error).toBeInstanceOf(ValidationError);
  });

  it('should be named after its subclass', () => {
    class InvalidThing extends ValidationError {}

    expect(new InvalidThing([]).name).toBe('InvalidThing');
  });

  it('should keep the code a subclass gives it', () => {
    expect(new ValidationError([], { code: 'thing.invalid' }).code).toBe('thing.invalid');
    expect(new ValidationError([]).code).toBeUndefined();
  });

  it('should read as the rule that failed when it has a code', () => {
    const error = new ValidationError(
      [
        { pointer: '', code: 'taken', template: 'The name {name} is taken', params: { name: 'a' } },
        { pointer: '/b', code: 'required', template: 'b is required' },
      ],
      { code: 'thing.invalid' }
    );

    expect(error.message).toBe('The name a is taken\nb is required');
  });

  it('should keep the cause', () => {
    const cause = new Error('ajv');

    expect(new ValidationError([], { cause }).cause).toBe(cause);
  });
});
