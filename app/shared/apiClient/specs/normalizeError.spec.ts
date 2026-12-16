import { normalizeHttpErrorBody } from '../normalizeError.js';

const problem = (body: Record<string, unknown>) =>
  normalizeHttpErrorBody({
    body,
    status: 404,
    statusText: 'Not Found',
    contentType: 'application/problem+json',
  });

describe('normalizeHttpErrorBody', () => {
  describe('problem details', () => {
    it('should fill the params into the message for the detail', () => {
      const error = problem({
        type: 'user.not_found',
        status: 404,
        message: 'User "{username}" not found',
        params: { username: 'joao' },
      });

      expect(error).toMatchObject({
        status: 404,
        code: 'user.not_found',
        detail: 'User "joao" not found',
      });
    });

    it('should keep type, message and params for the client to translate', () => {
      const error = problem({
        type: 'user.not_found',
        message: 'User "{username}" not found',
        params: { username: 'joao' },
      });

      expect(error.extensions).toEqual({
        type: 'user.not_found',
        message: 'User "{username}" not found',
        params: { username: 'joao' },
      });
    });

    it('should fall back to the status text when there is no message', () => {
      expect(problem({ type: 'not_found' }).detail).toBe('Not Found');
    });
  });

  describe('legacy body', () => {
    it('should keep the type, message and params of a contract error for the client to translate', () => {
      const error = normalizeHttpErrorBody({
        body: {
          error: 'User abc not found',
          prettyMessage: 'User abc not found',
          type: 'user.not_found',
          message: 'User {id} not found',
          params: { id: 'abc' },
        },
        status: 400,
        statusText: 'Bad Request',
        contentType: 'application/json',
      });

      expect(error).toMatchObject({
        code: 'User abc not found',
        detail: 'User abc not found',
        extensions: {
          type: 'user.not_found',
          message: 'User {id} not found',
          params: { id: 'abc' },
        },
      });
    });
  });
});
