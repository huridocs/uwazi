import request from 'supertest';
import type { Application } from 'express';
import { setUpApp } from '#api/utils/testingRoutes.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import requestShared from '#shared/JSONRequest.js';
import { PreserveRoutes } from '../routes.js';

import fixtures, { userId1, userId2 } from './fixtures.js';

describe('entities get searchString', () => {
  const user = { _id: userId2.toString(), username: 'user', role: 'admin' as const };
  const app: Application = setUpApp(PreserveRoutes, (req, _res, next) => {
    req.user = user;
    next();
  });

  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures, 'preserve-index-routes');
    jest.spyOn(requestShared, 'post').mockImplementation(async () =>
      Promise.resolve({
        json: { data: { token: 'sometoken' } },
        status: 200,
        headers: new Headers(),
        cookie: 'cooke',
        endpoint: { url: 'fake url', method: 'GET' },
      })
    );
  });

  afterAll(async () => testingEnvironment.tearDown());

  describe('GET', () => {
    it('should request a token and return config if existing', async () => {
      const { body } = await request(app).post('/api/preserve');

      expect(body.token).toBe('sometoken');
      expect(body.user).toBe(userId2.toString());
    });

    it('should request a token and config if config does not exist', async () => {
      user._id = userId1.toString();
      const { body } = await request(app).post('/api/preserve');

      expect(body.token).toBe('sometoken');
      expect(body.user).toBe(userId1.toString());
    });

    it('should respond 402 when preserve is not configured', async () => {
      await testingEnvironment.setUp({
        ...fixtures,
        settings: [{ ...fixtures.settings![0], features: {} }],
      });

      const { status, body } = await request(app).post('/api/preserve');

      expect(status).toBe(402);
      expect(body.error).toBe('Preserve configuration not found');
    });

    it('should respond 400 when the thesaurus it needs to create already exists', async () => {
      await testingEnvironment.setUp({
        ...fixtures,
        dictionaries: [{ name: 'Preserve', values: [] }],
      });

      const { status, body } = await request(app).post('/api/preserve');

      expect(status).toBe(400);
      expect(body.error).toBe('A thesaurus with name "Preserve" already exists');
    });
  });
});
