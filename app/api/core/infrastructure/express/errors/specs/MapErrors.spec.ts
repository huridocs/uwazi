import request from 'supertest';
import type { Application, Request, Response } from 'express';

import { ApplicationError, ExternalServiceError } from '#errors';
import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { setUpApp } from '#api/utils/testingRoutes.js';

import { MapErrors } from '../../decorators/MapErrors.js';
import { mapErrors } from '../mapErrors.js';

class NotFound extends ApplicationError {
  constructor() {
    super({ code: 'thing.not_found', template: 'Thing not found' });
  }
}

class GoneForGood extends NotFound {}

class Conflict extends ApplicationError {
  constructor() {
    super({ code: 'thing.conflict', template: 'Thing changed meanwhile' });
  }
}

let errorToThrow: Error;

class ThrowingController extends AbstractController {
  @MapErrors([
    [GoneForGood, 410],
    [NotFound, 404],
  ])
  protected async handle() {
    throw errorToThrow;
  }
}

const routes = (app: Application) => {
  app.get('/decorated', ThrowingController.createHandler());

  app.get(
    '/v1/not-found',
    mapErrors([[NotFound, 404]], async (_req: Request, _res: Response) => {
      throw new NotFound();
    })
  );
  app.get(
    '/v1/ok',
    mapErrors([[NotFound, 404]], async (_req: Request, res: Response) => {
      res.json({ ok: true });
    })
  );
};

const app = setUpApp(routes);

const throwing = async (error: Error) => {
  errorToThrow = error;
  return request(app).get('/decorated');
};

describe('mapping contract errors to statuses at the endpoint', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({
      settings: [{ languages: [{ key: 'en', label: 'English', default: true }] }],
    });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe('@MapErrors', () => {
    it('should answer the status mapped for the error', async () => {
      const response = await throwing(new NotFound());

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ type: 'thing.not_found', status: 404 });
    });

    it('should use the first mapping the error is an instance of', async () => {
      const response = await throwing(new GoneForGood());

      expect(response.status).toBe(410);
    });

    it('should leave unmapped errors at their class default', async () => {
      const unmapped = await throwing(new Conflict());
      const external = await throwing(new ExternalServiceError('s3', { cause: new Error('down') }));

      expect(unmapped.status).toBe(400);
      expect(external.status).toBe(503);
    });
  });

  describe('mapErrors() for V1 routes', () => {
    it('should answer the status mapped for the error', async () => {
      const response = await request(app).get('/v1/not-found');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ type: 'thing.not_found', status: 404 });
    });

    it('should not get in the way of a successful handler', async () => {
      const response = await request(app).get('/v1/ok');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ ok: true });
    });
  });
});
