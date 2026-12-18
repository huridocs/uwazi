import request from 'supertest';
import type { Application } from 'express';

import {
  DatavizDuplicateNameError,
  DatavizInvalidQueryError,
  DatavizLiveNotAllowedError,
  DatavizNotFoundError,
  DatavizProcessingError,
  DatavizQueryTimeoutError,
  DatavizSnapshotUnavailableError,
  DatavizUnauthorizedError,
} from '#api/dataviz.v2/domain/errors.js';
import { LoggerFactory } from '#api/core/infrastructure/factories/LoggerFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { setUpApp } from '#api/utils/testingRoutes.js';
import { DatavizController } from '../DatavizController.js';

let errorToThrow: Error;

class ThrowingController extends DatavizController {
  // eslint-disable-next-line class-methods-use-this
  protected async handle() {
    throw errorToThrow;
  }
}

const app = setUpApp((application: Application) => {
  application.get('/throwing', ThrowingController.createHandler());
});

describe('DatavizController', () => {
  beforeAll(async () =>
    testingEnvironment.setUp({
      settings: [{ languages: [{ key: 'en', label: 'English', default: true }] }],
    })
  );

  afterAll(async () => testingEnvironment.tearDown());

  it.each([
    { error: new DatavizNotFoundError('dv1'), status: 404, code: 'DATAVIZ_NOT_FOUND' },
    { error: new DatavizUnauthorizedError(), status: 401, code: 'DATAVIZ_UNAUTHORIZED' },
    { error: new DatavizProcessingError('dv1'), status: 503, code: 'DATAVIZ_PROCESSING' },
    {
      error: new DatavizSnapshotUnavailableError('dv1'),
      status: 503,
      code: 'DATAVIZ_SNAPSHOT_UNAVAILABLE',
    },
    { error: new DatavizQueryTimeoutError(), status: 503, code: 'DATAVIZ_QUERY_TIMEOUT' },
    {
      error: DatavizInvalidQueryError.nameRequired(),
      status: 400,
      code: 'dataviz.invalid_query.name_required',
    },
    {
      error: new DatavizLiveNotAllowedError(['MULTI_SOURCE']),
      status: 400,
      code: 'DATAVIZ_LIVE_NOT_ALLOWED',
    },
    { error: new DatavizDuplicateNameError('a'), status: 409, code: 'DATAVIZ_DUPLICATE_NAME' },
  ])('should respond $status to $code, with the code at the top level', async testCase => {
    errorToThrow = testCase.error;

    const response = await request(app).get('/throwing');

    expect(response.status).toBe(testCase.status);
    expect(response.body).toMatchObject({
      error: testCase.error.message,
      code: testCase.code,
      type: testCase.code,
    });
  });

  it('should log the error and answer with its request id', async () => {
    const debug = jest.fn();
    jest.spyOn(LoggerFactory, 'default').mockReturnValue({ debug } as any);
    errorToThrow = new DatavizQueryTimeoutError();

    const response = await request(app).get('/throwing');

    expect(response.body.requestId).toEqual(expect.any(String));
    expect(debug).toHaveBeenCalledWith(
      'DatavizQueryTimeoutError: Dataviz query timed out',
      expect.objectContaining({
        requestId: response.body.requestId,
        url: '/throwing',
        status: 503,
      })
    );
    jest.restoreAllMocks();
  });

  it('should leave any other error to the error middleware', async () => {
    errorToThrow = new Error('a bug');

    const response = await request(app).get('/throwing');

    expect(response.status).toBe(500);
    expect(response.body.code).toBeUndefined();
    expect(response.body.originalError).toContain('a bug');
  });
});
