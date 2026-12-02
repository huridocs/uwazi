/* eslint-disable max-statements */
import { captureException } from '@sentry/node-core/light';
import Ajv from 'ajv';
import { ZodError } from 'zod';
import { errors as elasticErrors } from '@elastic/elasticsearch';
import util, { inspect } from 'node:util';
import { UnauthorizedError } from '#api/authorization.v2/errors/UnauthorizedError.js';
import { OperationalError } from '#api/common.v2/errors/OperationalError.js';
import { ValidationError } from '#api/common.v2/validation/ValidationError.js';
import { config } from '#api/config.js';
import { DomainError } from '#api/core/domain/error/DomainError.js';
import { EntityNotFoundError } from '#api/core/domain/entity/errors.js';
import { FileNotFound } from '#api/files/FileNotFound.js';
import { S3Error } from '#api/files/S3Storage.js';
import { legacyLogger } from '#api/log/index.js';
import { PXValidationError } from '#api/paragraphExtraction/domain/PXValidationError.js';
import { IXValidationError } from '#api/services/informationextraction/IXValidationError.js';
import { ModelNotReadyError } from '#api/services/informationextraction/errors.js';
import { SuggestionAcceptanceError } from '#api/suggestions/errors.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { createError } from '#api/utils/index.js';
import { ContractErrorReport } from './ContractErrorReport.js';
import { FileNotFound as FileNotFoundV2 } from '../core/domain/files/errors.js';
import { NonRetryableJobError } from '#api/core/libs/queue/infrastructure/errors.js';
import {
  AccountLocked,
  InvalidCredentials,
  TwoFactorTokenRequired,
} from '#api/core/domain/user/errors.js';

const ajvPrettifier = error => {
  const errorMessage = [error.message];
  if (error.validations && error.validations.length) {
    error.validations.forEach(oneError => {
      if (oneError.instancePath) {
        errorMessage.push(`${oneError.instancePath}: ${oneError.message}`);
      } else {
        errorMessage.push(oneError.message);
      }
    });
  }
  return errorMessage.join('\n');
};

const fallbackPrettifier = (error, req) => {
  const url = req.originalUrl ? `\nurl: ${req.originalUrl}` : '';
  const body =
    req.body && Object.keys(req.body).length
      ? `\nbody: ${JSON.stringify(req.body, null, ' ')}`
      : '';
  const query =
    req.query && Object.keys(req.query).length
      ? `\nquery: ${JSON.stringify(req.query, null, ' ')}`
      : '';
  const errorString = `\n${error.message || JSON.stringify(error.json)}`;

  let errorMessage = `${url}${body}${query}${errorString}`;

  //if the resulting message is empty, or meaningless combination of characters ('{}')
  if (errorMessage.match(/^[{}\s]*$/g)) {
    errorMessage = JSON.stringify(error, null, 2);
  }

  return errorMessage;
};

const appendOriginalError = (message, originalError) =>
  `${message}\noriginal error: ${inspect(originalError)}`;

const obfuscateCredentials = req => {
  const obfuscated = req;
  if (req.body && req.body.password) {
    obfuscated.body.password = '########';
  }

  if (req.body && req.body.username) {
    obfuscated.body.username = '########';
  }

  return obfuscated;
};

// eslint-disable-next-line max-statements
const prettifyError = (error, { req = {}, uncaught = false } = {}) => {
  // An uncaught contract error is a crash like any other.
  const contractError = !uncaught && ContractErrorReport.for(error);
  if (contractError) return contractError;
  let result = error;

  if (error instanceof Error) {
    result = { code: 500, message: util.inspect(error), logLevel: 'error' };
  }

  if (error instanceof SyntaxError && error.type === 'entity.parse.failed') {
    result = { code: 400, message: util.inspect(error), logLevel: 'debug' };
  }

  if (error instanceof OperationalError) {
    result = { code: 400, message: util.inspect(error), logLevel: 'debug' };
  }

  if (
    error instanceof PXValidationError ||
    error instanceof IXValidationError ||
    error instanceof NonRetryableJobError
  ) {
    result = { code: 422, message: util.inspect(error), logLevel: 'debug' };
  }

  if (error instanceof S3Error) {
    result = { code: error.httpStatusCode || 503, message: util.inspect(error), logLevel: 'debug' };
  }

  // Elasticsearch's search thread pool queue is full and rejected the request under load;
  // this is transient backpressure, not a client mistake, so it maps to 503 rather than 400/500.
  if (error instanceof elasticErrors.ResponseError && error.statusCode === 429) {
    result = { code: 503, message: util.inspect(error), logLevel: 'debug' };
  }

  if (error instanceof Ajv.ValidationError) {
    result = { code: 422, message: error.message, validations: error.errors, logLevel: 'debug' };
  }

  if (error instanceof ZodError) {
    result = {
      code: 422,
      message: util.inspect(error),
      validations: error.issues || error.errors,
      logLevel: 'debug',
    };
  }

  if (error.name === 'ValidationError') {
    result = {
      code: 422,
      message: error.message,
      validations: error.properties,
      logLevel: 'debug',
    };
  }

  if (error instanceof ValidationError) {
    result = { code: 422, message: error.message, validations: error.errors, logLevel: 'debug' };
  }

  if (error instanceof DomainError) {
    result = { code: 400, message: error.message, logLevel: 'debug' };
  }

  if (error instanceof EntityNotFoundError) {
    result = { code: 404, message: error.message, logLevel: 'debug' };
  }

  if (error instanceof UnauthorizedError) {
    result = { code: 401, message: error.message, logLevel: 'debug' };
  }

  if (error instanceof FileNotFound || error instanceof FileNotFoundV2) {
    result = { code: 404, message: error.message, logLevel: 'debug' };
  }

  // The frontend login form branches on this exact status to switch to the 2FA prompt
  // (see app/react/V2/Routes/Auth/Login.tsx), matching the legacy `createError(..., 409)` behavior.
  if (error instanceof TwoFactorTokenRequired) {
    result = { code: 409, message: error.message, logLevel: 'debug' };
  }

  // A concurrent process/train run is a user-caused conflict, not a server failure.
  if (error instanceof ModelNotReadyError) {
    result = { code: 409, message: error.message, logLevel: 'debug' };
  }

  // Accepting a suggestion fails on the request, not the server: unknown ids, a mixed batch, a
  // suggestion carrying an extraction error, or a value the target property rejects. 422 keeps it
  // out of Sentry and — the point of the mapping — out of the `code >= 500` branch below, which
  // replaces the reason with 'A server side error has occurred'. The accept route answers 202 and
  // reports over the websocket, so that generic text was all the user ever saw.
  if (error instanceof SuggestionAcceptanceError) {
    result = { code: 422, message: error.message, logLevel: 'debug' };
  }

  // Failed authentication answers 401, not the generic DomainError 400: both API clients
  // read 401 as "not authenticated" — app/react/utils/api.js redirects to /login without a
  // toast, and V2's auth policy (app/react/V2/api/policies.ts) redirects on it — while 400
  // raises a notification over the login form's own inline error. Only `Login` throws these
  // two, so the override cannot reach another use case. `TwoFactorTokenInvalid` is
  // deliberately left on 400: `EnableTwoFactorAuth` throws it too, where the legacy status
  // was 409 rather than 401.
  if (error instanceof InvalidCredentials || error instanceof AccountLocked) {
    result = { code: 401, message: error.message, logLevel: 'debug' };
  }

  if (error instanceof URIError) {
    result = { code: 404, message: error.message, logLevel: 'debug' };
  }

  if (error.name === 'MongoError') {
    result.code = 500;
    result.logLevel = 'error';
  }

  if (error.message && error.message.match(/Cast to ObjectId failed for value/)) {
    result.code = 400;
    result.logLevel = 'debug';
  }

  if (error.message && error.message.match(/rison decoder error/)) {
    result.code = 400;
    result.logLevel = 'debug';
  }

  if (uncaught) {
    result.message = `uncaught exception or unhandled rejection, gracefully shutting down uwazi\n ${result.message}`;
    result.logLevel = 'error';
    result.code = 500;
  }

  const obfuscatedRequest = obfuscateCredentials(req);
  result.prettyMessage = error.ajv
    ? ajvPrettifier(result)
    : fallbackPrettifier(result, obfuscatedRequest);

  result.code = result.code || 500;
  result.logLevel = result.logLevel || 'error';
  return result;
};

const getErrorMessage = (data, error) => {
  const originalError = data.original || error;
  const prettyMessage = data.requestId
    ? `requestId: ${data.requestId} ${data.prettyMessage}`
    : data.prettyMessage;

  if (originalError instanceof Error) {
    const extendedError = appendOriginalError(prettyMessage, originalError);
    return data.tenantError
      ? `${extendedError}\n[Tenant error] ${data.tenantError.message}`
      : extendedError;
  }

  return prettyMessage;
};

const sendLog = (data, error, errorOptions) => {
  const messageToLog = getErrorMessage(data, error);
  if (data.logLevel === 'debug') {
    legacyLogger.debug(messageToLog, errorOptions);
    return;
  }

  legacyLogger.error(messageToLog, errorOptions);
};

function setRequestId(result) {
  try {
    const correlationId = ExecutionContext.getStore() ? ExecutionContext.correlationId : undefined;
    return { ...result, requestId: correlationId };
  } catch (err) {
    return { ...result, tenantError: err };
  }
}

const simplifyError = (result, original) => {
  const processedError = { ...result };
  delete processedError.original;

  if (original instanceof Error && processedError.code === 500 && original.name !== 'MongoError') {
    processedError.prettyMessage = original.message;
    processedError.error = original.message;
    delete processedError.message;
  } else {
    processedError.prettyMessage = processedError.prettyMessage || original.message;
  }

  return processedError;
};

const handleError = (_error, { req = {}, uncaught = false, useContext = true } = {}) => {
  const errorData = typeof _error === 'string' ? createError(_error, 500) : _error;

  const error = errorData || new Error('Unexpected error has occurred');
  let result = prettifyError(error, { req, uncaught });

  if (useContext) {
    result = setRequestId(result);
  }

  sendLog(result, error, {});

  result = simplifyError(result, error);

  if (config.sentry.dsn && result.logLevel === 'error') {
    captureException(error);
  }

  if (result.code >= 500) {
    result.prettyMessage = 'A server side error has occurred';
    result.error = 'A server side error has occurred';
    if (config.ENVIRONMENT !== 'production') {
      result.originalError = inspect(error);
    }
  }

  return result;
};

export { handleError, prettifyError };
