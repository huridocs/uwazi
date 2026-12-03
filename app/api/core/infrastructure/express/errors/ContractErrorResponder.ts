import { inspect } from 'node:util';
import type { Request, Response } from 'express';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { ErrorResponse } from './ErrorResponse.js';
import type { ErrorResponseBody } from './ErrorResponse.js';

type Exchange = {
  req: Request;
  res: Response;
  /** Fields this endpoint's clients read, next to the ones of the contract. */
  extend?: (body: ErrorResponseBody) => Record<string, unknown>;
};

/** Logs an error of the contract and answers the request with it. */
class ContractErrorResponder {
  /** Returns false, having done nothing, when the error does not belong to the contract. */
  static respond(error: unknown, { req, res, extend = () => ({}) }: Exchange): boolean {
    const response = ErrorResponse.for(error, ContractErrorResponder.currentRequestId());
    if (!response) return false;

    const { name, message, cause } = error as Error;
    LoggerFactory.default()[response.logLevel](`${name}: ${message}`, {
      namespace: 'Error_Middleware',
      requestId: response.body.requestId,
      url: req.originalUrl,
      method: req.method,
      status: response.status,
      ...(cause ? { cause: inspect(cause) } : {}),
    });

    res.status(response.status);
    res.set(response.headers);
    res.json({ ...response.body, ...extend(response.body) });
    return true;
  }

  private static currentRequestId(): string | undefined {
    try {
      return ExecutionContext.getStore() ? ExecutionContext.correlationId : undefined;
    } catch {
      return undefined;
    }
  }
}

export { ContractErrorResponder };
