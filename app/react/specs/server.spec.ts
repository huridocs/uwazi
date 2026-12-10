import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';

import { EntryServer } from '#app/entry-server.js';
import { serverSideRender } from '#app/server.js';

jest.mock('#app/entry-server.js', () => ({ EntryServer: jest.fn() }));

jest.mock('#api-client/server', () => ({
  PageRequestScope: {
    run: jest.fn((_req: unknown, fn: () => unknown) => fn()),
  },
}));

const entryServer = jest.mocked(EntryServer);
const pageRequestScopeRun = jest.mocked(
  (jest.requireMock('#api-client/server') as { PageRequestScope: { run: jest.Mock } })
    .PageRequestScope.run
);

const appWithErrorHandler = (handled: unknown[]) => {
  const app = express();
  serverSideRender(app);
  // eslint-disable-next-line max-params -- express only treats a 4-argument function as an error handler
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    handled.push(error);
    res.status(500).json({ error: 'handled' });
  });
  return app;
};

describe('serverSideRender', () => {
  beforeEach(() => {
    entryServer.mockReset();
    pageRequestScopeRun.mockClear();
    pageRequestScopeRun.mockImplementation((_req, fn) => fn());
  });

  it('should hand an error thrown while rendering to the express error handler', async () => {
    const failure = new Error('render failed');
    entryServer.mockRejectedValue(failure);
    const handled: unknown[] = [];

    const response = await request(appWithErrorHandler(handled)).get('/en/library');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'handled' });
    expect(handled).toEqual([failure]);
  });

  it('should leave a successful render alone', async () => {
    entryServer.mockImplementation(async (_req, res) => {
      res.status(200).send('<html></html>');
    });
    const handled: unknown[] = [];

    const response = await request(appWithErrorHandler(handled)).get('/en/library');

    expect(response.status).toBe(200);
    expect(response.text).toBe('<html></html>');
    expect(handled).toEqual([]);
  });

  it('should open PageRequestScope around the render so serverApiClient can act as the page', async () => {
    entryServer.mockImplementation(async (_req, res) => {
      res.status(200).send('<html></html>');
    });

    await request(appWithErrorHandler([])).get('/en/library');

    expect(pageRequestScopeRun).toHaveBeenCalledTimes(1);
    expect(pageRequestScopeRun.mock.calls[0]?.[0]).toMatchObject({
      method: 'GET',
      url: '/en/library',
    });
    expect(entryServer).toHaveBeenCalledTimes(1);
  });
});
