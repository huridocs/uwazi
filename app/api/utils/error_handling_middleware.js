import { handleError } from './handleError.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { ClientAbortedRequestError } from '#api/common.v2/errors/ClientAbortedRequestError.js';
import { ErrorResponse } from '#api/core/infrastructure/express/errors/ErrorResponse.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { inspect } from 'node:util';

const currentRequestId = () => {
  try {
    return ExecutionContext.getStore() ? ExecutionContext.correlationId : undefined;
  } catch {
    return undefined;
  }
};

/** An unexpected error says nothing about itself, so its problem details are always the same. */
const internalErrorProblem = (status, { prettyMessage }) =>
  status === 500 ? { type: 'internal_error', status, detail: prettyMessage } : {};

const respondToContractError = (error, req, res) => {
  const response = ErrorResponse.for(error, currentRequestId());
  if (!response) return false;

  LoggerFactory.default()[response.logLevel](`${error.name}: ${error.message}`, {
    namespace: 'Error_Middleware',
    requestId: response.body.requestId,
    url: req.originalUrl,
    method: req.method,
    status: response.status,
    ...(error.cause ? { cause: inspect(error.cause) } : {}),
  });

  res.status(response.status);
  res.set(response.headers);
  res.json(response.body);
  return true;
};

// eslint-disable-next-line import/no-default-export, consistent-return
export default (error, req, res, next) => {
  // ClientAbortedRequestError: connection already closed by client, nothing to do
  if (error instanceof ClientAbortedRequestError && req.aborted) {
    return;
  }

  if (res.headersSent) {
    LoggerFactory.default().debug('Headers already sent when error middleware called', {
      namespace: 'Error_Middleware',

      url: req.url,
      method: req.method,
      routePath: req.route?.path,

      aborted: req.aborted,
      statusCodeSent: res.statusCode,

      errorMessage: error.message,
      errorCode: error.code,
      errorName: error.name,
      errorStack: error.stack,

      query: JSON.stringify(req.query),

      notify: true,
    });

    return next(error);
  }

  if (respondToContractError(error, req, res)) return;

  const { message, code, ...rest } = handleError(error, { req });
  res.status(code);
  res.json({ error: message, ...rest, ...internalErrorProblem(code, rest) });
};
