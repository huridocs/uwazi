import request from 'supertest';
import type { Application, Request, Response } from 'express';

import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { setUpApp } from '#api/utils/testingRoutes.js';

const app = setUpApp((application: Application) => {
  application.post('/api/thing', (_req: Request, res: Response) => {
    res.json({});
  });
});

describe('LibraryError', () => {
  beforeAll(async () =>
    testingEnvironment.setUp({
      settings: [{ languages: [{ key: 'en', label: 'English', default: true }] }],
    })
  );

  afterAll(async () => testingEnvironment.tearDown());

  it('should recognise what the body parser throws for a body that is not JSON', async () => {
    const response = await request(app)
      .post('/api/thing')
      .set('Content-Type', 'application/json')
      .send('{"a":');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      type: 'request.malformed_body',
      error: 'The request body is not valid JSON',
    });
    expect(response.text).not.toContain('node_modules');
  });
});
