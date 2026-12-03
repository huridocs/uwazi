import { ValidationError } from '#errors';
import { HttpErrorStatus } from '#api/core/infrastructure/express/errors/HttpErrorStatus.js';
import middleware from '../validateRequest.js';

describe('validateRequest', () => {
  let next;
  let res;
  const req = {};

  beforeEach(() => {
    next = jest.fn();
    res = {
      json: jest.fn(),
      status: jest.fn(),
      error: jest.fn(),
    };
  });

  it('should call next when body or query is valid', async () => {
    const schema = {
      type: 'object',
      properties: {
        body: {
          type: 'object',
          properties: {
            prop1: { type: 'string' },
            prop2: { type: 'number' },
          },
        },
        query: {
          type: 'object',
          properties: {
            prop1: { type: 'string' },
            prop2: { type: 'number' },
          },
        },
      },
    };

    req.body = { prop1: 'string', prop2: 25 };
    await middleware(schema)(req, res, next);
    expect(next).toHaveBeenCalledWith();

    next.mockReset();
    req.query = { prop1: 'string', prop2: 25 };
    await middleware(schema)(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('should call next with the native error when the schema does not compile', async () => {
    await middleware({ type: 'not a type' })(req, res, next);
    const [error] = next.mock.calls[0];

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ValidationError);
    expect(HttpErrorStatus.of(error)).toBeUndefined();
  });

  it('should call next with the error', async () => {
    const schema = {
      type: 'object',
      properties: {
        body: {
          type: 'object',
          properties: {
            prop1: { type: 'string' },
            prop2: { type: 'number' },
          },
        },
      },
    };

    req.body = { prop1: 55, prop2: 'must be number' };
    await middleware(schema)(req, res, next);
    const [error] = next.mock.calls[0];

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.errors).toEqual([
      {
        pointer: '/body/prop1',
        code: 'type',
        template: 'must be string',
        message: 'must be string',
      },
      {
        pointer: '/body/prop2',
        code: 'type',
        template: 'must be number',
        message: 'must be number',
      },
    ]);
  });

  it('should name each property the schema does not allow', async () => {
    const schema = {
      type: 'object',
      properties: { query: { type: 'object', additionalProperties: false } },
    };

    await middleware(schema)({ query: { foo: 1, bar: 2 } }, res, next);
    const [error] = next.mock.calls[0];

    expect(error.errors).toEqual([
      {
        pointer: '/query',
        code: 'additionalProperties',
        template: 'must NOT have additional properties: {property}',
        params: { property: 'foo' },
        message: 'must NOT have additional properties: foo',
      },
      expect.objectContaining({
        params: { property: 'bar' },
        message: 'must NOT have additional properties: bar',
      }),
    ]);
  });

  it('should keep answering a malformed request with 400', async () => {
    const schema = { type: 'object', required: ['body'] };

    await middleware(schema)({}, res, next);
    const [error] = next.mock.calls[0];

    expect(HttpErrorStatus.of(error)).toBe(400);
  });
});
