import { ApplicationError, ExternalServiceError, ValidationError } from '#errors';
import { ErrorResponse } from '../ErrorResponse.js';
import { HttpErrorStatus } from '../HttpErrorStatus.js';

class UsernameExists extends ApplicationError<{ username: string }> {
  constructor(username: string) {
    super({
      code: 'user.duplicated_user',
      template: 'The username "{username}" already exists',
      params: { username },
    });
  }
}

const requestId = 'abc123';

describe('ErrorResponse', () => {
  describe('ApplicationError', () => {
    it('should answer 400 with the legacy fields and the problem details', () => {
      const response = ErrorResponse.for(new UsernameExists('joao'), requestId);

      expect(response).toEqual({
        status: 400,
        headers: {},
        logLevel: 'debug',
        body: {
          error: 'The username "joao" already exists',
          prettyMessage: 'The username "joao" already exists',
          requestId,
          type: 'user.duplicated_user',
          status: 400,
          message: 'The username "{username}" already exists',
          params: { username: 'joao' },
        },
      });
    });

    it('should answer the status the endpoint assigned', () => {
      const error = new UsernameExists('joao');
      HttpErrorStatus.assign(error, 409);

      const response = ErrorResponse.for(error, requestId);

      expect(response?.status).toBe(409);
      expect(response?.body.status).toBe(409);
    });
  });

  describe('notFound', () => {
    it('should answer 404 with the legacy fields and the problem details', () => {
      expect(ErrorResponse.notFound('Template not found', requestId)).toEqual({
        status: 404,
        headers: {},
        logLevel: 'debug',
        body: {
          error: 'Template not found',
          prettyMessage: 'Template not found',
          requestId,
          type: 'not_found',
          status: 404,
          message: 'Template not found',
        },
      });
    });
  });

  describe('ValidationError', () => {
    const error = new ValidationError([
      {
        pointer: 'body.date',
        type: 'invalid_date',
        template: 'must be a date ({format})',
        params: { format: 'YYYY-MM-DD' },
      },
      { pointer: '', type: 'required', template: "must have required property 'title'" },
    ]);

    it('should answer 422 with every field in the legacy and the new shape', () => {
      const response = ErrorResponse.for(error, requestId);

      expect(response).toEqual({
        status: 422,
        headers: {},
        logLevel: 'debug',
        body: {
          error: 'validation failed',
          prettyMessage:
            "validation failed\nbody.date: must be a date (YYYY-MM-DD)\nmust have required property 'title'",
          validations: [
            {
              instancePath: '/body/date',
              message: 'must be a date (YYYY-MM-DD)',
              keyword: 'invalid_date',
            },
            {
              instancePath: '',
              message: "must have required property 'title'",
              keyword: 'required',
            },
          ],
          requestId,
          type: 'validation_error',
          status: 422,
          errors: [
            {
              pointer: 'body.date',
              type: 'invalid_date',
              message: 'must be a date ({format})',
              params: { format: 'YYYY-MM-DD' },
              instancePath: '/body/date',
              keyword: 'invalid_date',
            },
            {
              pointer: '',
              type: 'required',
              message: "must have required property 'title'",
              instancePath: '',
              keyword: 'required',
            },
          ],
        },
      });
    });
  });

  describe('ValidationError of a named rule', () => {
    const nameTaken = () =>
      new ValidationError([{ pointer: '', type: 'taken', template: 'The name is taken' }], {
        code: 'thing.name_taken',
      });

    it('should keep the generic legacy error on a 422, as controllers always answered', () => {
      expect(ErrorResponse.for(nameTaken(), requestId)?.body).toMatchObject({
        error: 'validation failed',
        prettyMessage: 'validation failed\nThe name is taken',
        type: 'validation_error',
      });
    });

    it('should keep its own text as the legacy error where a V1 route answers 400', () => {
      const error = nameTaken();
      HttpErrorStatus.assign(error, 400);

      expect(ErrorResponse.for(error, requestId)?.body).toMatchObject({
        error: 'The name is taken',
        prettyMessage: 'validation failed\nThe name is taken',
      });
    });
  });

  describe('ExternalServiceError', () => {
    it('should answer 503 without naming the service, logged as a warning', () => {
      const response = ErrorResponse.for(
        new ExternalServiceError('segmentation', { cause: new Error('ECONNREFUSED') }),
        requestId
      );

      expect(response).toEqual({
        status: 503,
        headers: {},
        logLevel: 'warning',
        body: {
          error: 'A dependent service is unavailable',
          prettyMessage: 'A dependent service is unavailable',
          requestId,
          type: 'service_unavailable',
          status: 503,
          message: 'A dependent service is unavailable',
          params: {},
          retryable: true,
        },
      });
    });

    it('should answer the code and text of the error when it has a text', () => {
      const text = 'The OCR service is unavailable';
      const response = ErrorResponse.for(
        new ExternalServiceError('ocr', {
          cause: new Error('ECONNREFUSED'),
          code: 'ocr.service_unavailable',
          template: text,
        }),
        requestId
      );

      expect(response?.body).toEqual({
        error: text,
        prettyMessage: text,
        requestId,
        type: 'ocr.service_unavailable',
        status: 503,
        message: text,
        params: {},
        retryable: true,
      });
    });

    it('should answer the generic code and text when the error has a code but no text', () => {
      const response = ErrorResponse.for(
        new ExternalServiceError('s3', { cause: new Error('SlowDown'), code: 's3.slow_down' }),
        requestId
      );

      expect(response?.body).toMatchObject({
        type: 'service_unavailable',
        message: 'A dependent service is unavailable',
      });
    });

    it('should tell the client when to retry, in whole seconds', () => {
      const response = ErrorResponse.for(
        new ExternalServiceError('s3', { cause: new Error('SlowDown'), retryAfterMs: 1500 }),
        requestId
      );

      expect(response?.headers).toEqual({ 'Retry-After': '2' });
    });
  });

  it('should leave any other error to the legacy handler', () => {
    expect(ErrorResponse.for(new Error('boom'), requestId)).toBeUndefined();
    expect(ErrorResponse.for({ message: 'legacy', code: 404 }, requestId)).toBeUndefined();
  });

  it('should omit the request id when there is none', () => {
    const response = ErrorResponse.for(new UsernameExists('joao'));

    expect(response?.body).not.toHaveProperty('requestId');
  });
});
