import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';

import { PageRequestScope } from '#api-client/server';
import { EntryServer } from '#app/entry-server.js';
import { serverSideRender } from '#app/server.js';

jest.mock('#app/entry-server.js', () => ({ EntryServer: jest.fn() }));

const entryServer = jest.mocked(EntryServer);

describe('serverSideRender PageRequestScope', () => {
  beforeEach(() => {
    entryServer.mockReset();
  });

  it('should make the page request available to serverApiClient during EntryServer', async () => {
    let scopedRequest: Request | undefined;
    entryServer.mockImplementation(async (req, res) => {
      scopedRequest = PageRequestScope.current();
      expect(scopedRequest).toBe(req);
      res.status(200).send('<html></html>');
    });

    const app = express();
    serverSideRender(app);
    // eslint-disable-next-line max-params -- express only treats a 4-argument function as an error handler
    app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      res.status(500).json({ error: String(error) });
    });

    const response = await request(app).get('/en/settings/languages');

    expect(response.status).toBe(200);
    expect(entryServer).toHaveBeenCalledTimes(1);
    expect(scopedRequest).toBeDefined();
    expect(() => PageRequestScope.current()).toThrow(/No page request in scope/);
  });
});
