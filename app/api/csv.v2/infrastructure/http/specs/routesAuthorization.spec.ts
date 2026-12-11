import { Application, NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { setUpApp } from '#api/utils/testingRoutes.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { UserRole } from '#shared/types/userSchema.js';
import { fixtures } from '#api/files/specs/fixtures.js';
import { csvImportRoutes } from '../routes.js';
import { clearCsvStores } from '../../../specs/csvBackendTest.js';

const IMPORT_ID = '000000000000000000000401';

const endpoints = [
  { method: 'post', url: '/api/csvImportEntities' },
  { method: 'get', url: '/api/csvImportEntities/imports' },
  { method: 'get', url: `/api/csvImportEntities/imports/${IMPORT_ID}` },
  { method: 'post', url: `/api/csvImportEntities/imports/${IMPORT_ID}/cancel` },
  { method: 'get', url: `/api/csvImportEntities/imports/${IMPORT_ID}/failed-rows-csv` },
] as const;

describe('csv v2 routes authorization', () => {
  let user: { _id: string; role: `${UserRole}` } | undefined;

  const app: Application = setUpApp(
    csvImportRoutes,
    (req: Request, _res: Response, next: NextFunction) => {
      (req as any).user = user;
      next();
    }
  );

  beforeAll(async () => {
    await testingEnvironment.setUp(fixtures, { postgres: true });
  });

  beforeEach(async () => {
    await testingEnvironment.runWithContext(clearCsvStores);
  });

  afterAll(async () => testingEnvironment.tearDown());

  const send = async (endpoint: (typeof endpoints)[number]) =>
    endpoint.method === 'get' ? request(app).get(endpoint.url) : request(app).post(endpoint.url);

  describe.each(endpoints)('$method $url', endpoint => {
    it.each([UserRole.ADMIN, UserRole.EDITOR])('should let an %s through', async role => {
      user = { _id: '000000000000000000000402', role };

      const response = await send(endpoint);

      expect(response.status).not.toBe(401);
    });

    it.each([
      {
        who: 'a collaborator',
        as: { _id: '000000000000000000000403', role: UserRole.COLLABORATOR },
      },
      { who: 'an anonymous visitor', as: undefined },
    ])('should reject $who', async ({ as }) => {
      user = as;

      const response = await send(endpoint);

      expect(response.status).toBe(401);
    });
  });

  it('should list the imports to an editor', async () => {
    user = { _id: '000000000000000000000402', role: UserRole.EDITOR };

    const response = await request(app).get('/api/csvImportEntities/imports');

    expect(response.status).toBe(200);
  });
});
