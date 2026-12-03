import Ajv from 'ajv';
import { z } from 'zod';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import middleware from '../error_handling_middleware.js';
import { legacyLogger } from '../../log.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { ClientAbortedRequestError } from '#api/common.v2/errors/ClientAbortedRequestError.js';
import { ApplicationError, ExternalServiceError } from '#errors';
import { HttpErrorStatus } from '#api/core/infrastructure/express/errors/HttpErrorStatus.js';

describe('Error handling middleware', () => {
  let next;
  let res;
  let req = {};
  let mockLogger;

  const contextRequestId = '1234';
  beforeEach(() => {
    req = {};
    next = jest.fn();
    res = { json: jest.fn(), status: jest.fn(), headersSent: false };
    mockLogger = {
      error: jest.fn(),
      info: jest.fn(),
      debug: jest.fn(),
      warning: jest.fn(),
      critical: jest.fn(),
    };
    jest.spyOn(legacyLogger, 'error').mockImplementation(() => {});
    jest.spyOn(ExecutionContext, 'getStore').mockReturnValue({});
    jest.spyOn(ExecutionContext, 'correlationId', 'get').mockReturnValue(contextRequestId);
    jest.spyOn(LoggerFactory, 'default').mockReturnValue(mockLogger);
  });

  it('should respond with the error and error code as status', () => {
    const error = { message: 'error', code: 500 };
    middleware(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'A server side error has occurred',
        logLevel: 'error',
        prettyMessage: 'A server side error has occurred',
        requestId: contextRequestId,
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('should answer an unexpected error as an opaque problem, next to the legacy fields', () => {
    middleware(new Error('secret detail'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'A server side error has occurred',
        prettyMessage: 'A server side error has occurred',
        requestId: contextRequestId,
        type: 'internal_error',
        status: 500,
        detail: 'A server side error has occurred',
      })
    );
  });

  it('should not call a legacy error below 500 an internal one', () => {
    middleware(new URIError('bad uri'), req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json.mock.calls[0][0]).not.toHaveProperty('type');
  });

  it('should log the url', () => {
    const error = { message: 'error', code: 500 };
    req.originalUrl = 'url';
    middleware(error, req, res, next);

    expect(legacyLogger.error).toHaveBeenCalledWith(
      `requestId: ${contextRequestId} \nurl: url\nerror`,
      {}
    );
  });

  it('should log the error body', () => {
    const error = { message: 'error', code: 500 };
    req.body = { param: 'value', param2: 'value2' };
    middleware(error, req, res, next);
    expect(legacyLogger.error).toHaveBeenCalledWith(
      `requestId: ${contextRequestId} \nbody: ${JSON.stringify(req.body, null, ' ')}\nerror`,
      {}
    );

    req.body = {};
    middleware(error, req, res, next);
    expect(legacyLogger.error).toHaveBeenCalledWith(`requestId: ${contextRequestId} \nerror`, {});
  });

  it('should log the error query', () => {
    const error = { message: 'error', code: 500 };
    req.query = { param: 'value', param2: 'value2' };
    middleware(error, req, res, next);

    expect(legacyLogger.error).toHaveBeenCalledWith(
      `requestId: ${contextRequestId} \nquery: ${JSON.stringify(req.query, null, ' ')}\nerror`,
      {}
    );
    expect(next).not.toHaveBeenCalled();
  });

  describe('when headers are already sent', () => {
    it('should log comprehensive diagnostic information', () => {
      const error = {
        message: 'Cannot set headers after they are sent to the client',
        code: 'ERR_HTTP_HEADERS_SENT',
        name: 'Error',
        stack: 'Error: Cannot set headers...\n    at ...',
      };
      req = {
        url: '/en/library',
        method: 'GET',
        route: { path: '/en/:locale' },
        user: { _id: 'user123', role: 'admin' },
        aborted: false,
        headers: { 'user-agent': 'test' },
        query: { q: 'search' },
      };
      res.headersSent = true;
      res.statusCode = 200;

      middleware(error, req, res, next);

      expect(mockLogger.debug).toHaveBeenCalledWith(
        'Headers already sent when error middleware called',
        {
          namespace: 'Error_Middleware',
          url: '/en/library',
          method: 'GET',
          routePath: '/en/:locale',
          aborted: false,
          statusCodeSent: 200,
          errorMessage: 'Cannot set headers after they are sent to the client',
          errorCode: 'ERR_HTTP_HEADERS_SENT',
          errorName: 'Error',
          errorStack: 'Error: Cannot set headers...\n    at ...',
          query: JSON.stringify({ q: 'search' }),
          notify: true,
        }
      );
      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    it('should pass error to next when headers already sent', () => {
      const error = { message: 'error', code: 500 };
      res.headersSent = true;

      middleware(error, req, res, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });

  describe('when error is ClientAbortedRequestError', () => {
    it('should silently return when req.aborted is true', () => {
      const error = new ClientAbortedRequestError('Client aborted the request');
      req = {
        url: '/api/files/download/somefile.pdf',
        method: 'GET',
        route: { path: '/api/files/download/:filename' },
        aborted: true,
      };

      middleware(error, req, res, next);

      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
      expect(mockLogger.debug).not.toHaveBeenCalled();
    });

    it('should silently return when req.aborted is true and headers already sent', () => {
      const error = new ClientAbortedRequestError('Client aborted the request');
      req = {
        url: '/api/files/download/somefile.pdf',
        method: 'GET',
        route: { path: '/api/files/download/:filename' },
        aborted: true,
      };
      res.headersSent = true;
      res.statusCode = 200;

      middleware(error, req, res, next);

      expect(mockLogger.debug).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });

    it('should handle normally when req.aborted is false', () => {
      const error = new ClientAbortedRequestError('Client aborted the request');
      req = {
        url: '/api/files/download/somefile.pdf',
        method: 'GET',
        route: { path: '/api/files/download/:filename' },
        aborted: false,
      };

      middleware(error, req, res, next);

      expect(res.status).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('when the error belongs to the error contract', () => {
    class LastAdmin extends ApplicationError {
      constructor() {
        super({ code: 'user.last_admin', template: 'Cannot remove the last remaining admin' });
      }
    }

    beforeEach(() => {
      res.set = jest.fn();
      req.originalUrl = '/api/users';
      legacyLogger.error.mockClear();
    });

    it('should answer with its status and problem details, keeping the legacy fields', () => {
      middleware(new LastAdmin(), req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.set).toHaveBeenCalledWith({});
      expect(res.json).toHaveBeenCalledWith({
        error: 'Cannot remove the last remaining admin',
        prettyMessage: 'Cannot remove the last remaining admin',
        requestId: contextRequestId,
        type: 'user.last_admin',
        status: 400,
        detail: 'Cannot remove the last remaining admin',
        template: 'Cannot remove the last remaining admin',
        params: {},
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should answer the status the endpoint assigned', () => {
      const error = new LastAdmin();
      HttpErrorStatus.assign(error, 409);

      middleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should log it at its level, never as an error', () => {
      middleware(new LastAdmin(), req, res, next);

      expect(mockLogger.debug).toHaveBeenCalledWith(
        'LastAdmin: Cannot remove the last remaining admin',
        expect.objectContaining({ requestId: contextRequestId, url: '/api/users', status: 400 })
      );
      expect(mockLogger.error).not.toHaveBeenCalled();
      expect(legacyLogger.error).not.toHaveBeenCalled();
    });

    it('should log a dependency failure as a warning, with the service and the cause', () => {
      const cause = new Error('ECONNREFUSED');

      middleware(
        new ExternalServiceError('segmentation', { cause, retryAfterMs: 1000 }),
        req,
        res,
        next
      );

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.set).toHaveBeenCalledWith({ 'Retry-After': '1' });
      expect(mockLogger.warning).toHaveBeenCalledWith(
        'ExternalServiceError: External service "segmentation" is unavailable',
        expect.objectContaining({ cause: expect.stringContaining('ECONNREFUSED') })
      );
    });
  });

  describe('when a library rejects the request', () => {
    beforeEach(() => {
      res.set = jest.fn();
    });

    it('should answer a Zod error as a validation problem', () => {
      const { error } = z.object({ title: z.string().min(1, 'Title is required') }).safeParse({
        title: '',
      });

      middleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(422);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'validation_error',
          error: 'validation failed',
          prettyMessage: 'validation failed\n/title: Title is required',
          requestId: contextRequestId,
        })
      );
    });

    it('should answer an AJV error as a validation problem', () => {
      const error = new Ajv.ValidationError([
        { instancePath: '/title', keyword: 'type', params: {}, message: 'must be string' },
      ]);

      middleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(422);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'validation_error',
          error: 'validation failed',
          validations: [{ instancePath: '/title', message: 'must be string', keyword: 'type' }],
        })
      );
    });

    it('should answer a body that is not JSON without exposing the stack trace', () => {
      const error = Object.assign(new SyntaxError('Unexpected end of JSON input'), {
        type: 'entity.parse.failed',
      });

      middleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'The request body is not valid JSON',
        prettyMessage: 'The request body is not valid JSON',
        requestId: contextRequestId,
        type: 'request.malformed_body',
        status: 400,
        detail: 'The request body is not valid JSON',
        template: 'The request body is not valid JSON',
        params: {},
      });
    });
  });
});
