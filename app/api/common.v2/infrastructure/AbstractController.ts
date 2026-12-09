import { ZodError } from 'zod';
import type { Request, Response } from 'express';

import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { tenants } from '#api/tenants/index.js';
import { ZodValidationError } from '#api/core/infrastructure/express/errors/ZodValidationError.js';
import { ErrorResponse } from '#api/core/infrastructure/express/errors/ErrorResponse.js';
import { User } from '#api/users.v2/model/User.js';

export type Dependencies<RequestBody = any> = {
  response: Response;
  request: Request<any, any, RequestBody>;
};

export abstract class AbstractController<RequestBody = any> {
  constructor(private dependencies: Dependencies<RequestBody>) {}

  protected abstract handle(): Promise<void>;

  async handleAsync() {
    try {
      await this.handle();
    } catch (e) {
      if (e instanceof ZodError) throw ZodValidationError.from(e);
      throw e;
    }
  }

  /**
   * Adapts the controller class to an Express route handler.
   * In this static context, `this` refers to the constructor of the
   * class that is calling this method (e.g., TemplateMutationController).
   */
  static createHandler() {
    return async (request: Request, response: Response) => {
      /* @ts-ignore - 'this' is a constructor, so 'new' is valid*/
      const instance = new this({ request, response }) as AbstractController;

      return instance.handleAsync();
    };
  }

  protected get request() {
    return this.dependencies.request;
  }

  protected get user(): User {
    return User.createFrom(this.dependencies.request.user);
  }

  protected get response() {
    return this.dependencies.response;
  }

  protected get language() {
    return this.request.language as LanguageISO6391;
  }

  // eslint-disable-next-line class-methods-use-this
  protected get tenantName() {
    return tenants.current().name;
  }

  protected ensureUser() {
    if (this.user.isAnonymous()) {
      throw new Error('User not found');
    }
  }

  protected jsonResponse(body: any) {
    this.response.status(200).json(body);
  }

  protected ok() {
    this.response.status(200).send();
  }

  protected notFound(detail = 'Not found') {
    const { status, body } = ErrorResponse.notFound(detail);
    this.response.status(status).json(body);
  }
}
