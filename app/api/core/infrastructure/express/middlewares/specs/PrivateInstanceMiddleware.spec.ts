import type { NextFunction, Request, Response } from 'express';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { SettingsDataSourceFactory } from '#api/core/infrastructure/factories/SettingsDataSourceFactory.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';
import { privateInstanceMiddleware } from '../PrivateInstanceMiddleware.js';

const setSettings = async (settings: { private: boolean }) => {
  await testingEnvironment.setUp({ settings: [settings] });
};

describe('privateInstanceMiddleware', () => {
  let req: Request;
  let res: Response;
  let next: NextFunction;

  beforeEach(() => {
    jest.restoreAllMocks();
    req = { url: '', path: '' } as Request;
    res = {
      status: jest.fn(),
      json: jest.fn(),
      redirect: jest.fn(),
    } as unknown as Response;
    next = jest.fn();
  });

  afterAll(async () => testingEnvironment.tearDown());

  const run = async () =>
    testingEnvironment.runWithContext(async () => privateInstanceMiddleware(req, res, next));

  it('should call next when there is a user in the request, regardless of privacy', async () => {
    await setSettings({ private: true });
    req.user = { username: 'test' } as Request['user'];

    await run();

    expect(next).toHaveBeenCalled();
    expect(res.redirect).not.toHaveBeenCalled();
  });

  it('should call next when the instance is not private', async () => {
    await setSettings({ private: false });

    await run();

    expect(next).toHaveBeenCalled();
    expect(res.redirect).not.toHaveBeenCalled();
  });

  it('should call next with the error when the settings cannot be read', async () => {
    await setSettings({ private: true });
    jest.spyOn(SettingsDataSourceFactory, 'cached').mockReturnValue({
      get: async () => {
        throw new Error('error');
      },
    } as unknown as SettingsDataSource);

    await run();

    expect(next).toHaveBeenCalledWith(new Error('error'));
  });

  describe('when private and unauthenticated', () => {
    beforeEach(async () => {
      await setSettings({ private: true });
    });

    it.each([
      '/login',
      '/setpassword/somehash',
      '/unlockaccount/someAccount',
      '/embed/dataviz/abc123',
    ])('should call next for the allowed route %s', async path => {
      req.path = path;
      req.url = path;

      await run();

      expect(next).toHaveBeenCalled();
    });

    it.each([
      '/api/recoverpassword',
      '/api/resetpassword',
      '/api/unlockaccount',
      '/api/public',
    ])('should call next for the allowed api call %s', async path => {
      req.path = path;
      req.url = path;

      await run();

      expect(next).toHaveBeenCalled();
    });

    it.each(['/api/someendpoint', '/uploaded_documents/somefile.png'])(
      'should return 401 for the forbidden route %s',
      async path => {
        req.path = path;
        req.url = path;

        await run();

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
        expect(next).not.toHaveBeenCalled();
      }
    );

    it('should redirect to /login for any other route', async () => {
      req.path = '/some/page';
      req.url = '/some/page';

      await run();

      expect(res.redirect).toHaveBeenCalledWith('/login?redirect=%2Fsome%2Fpage');
      expect(next).not.toHaveBeenCalled();
    });

    it('should keep the requested url on the login redirect', async () => {
      req.originalUrl = '/en/library/?q=some-search';
      req.path = '/en/library/';
      req.url = '/en/library/?q=some-search';

      await run();

      expect(res.redirect).toHaveBeenCalledWith(
        '/login?redirect=%2Fen%2Flibrary%2F%3Fq%3Dsome-search'
      );
    });

    it.each([
      ['/api/entities', '/api/entities?sharedId=abc123&login'],
      ['/api/thesauris', '/api/thesauris?login'],
      ['/api/files/file.pdf', '/api/files/file.pdf?login'],
    ])('should return 401 for %s instead of allowing the request', async (path, url) => {
      req.path = path;
      req.url = url;

      await run();

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Unauthorized' });
      expect(next).not.toHaveBeenCalled();
    });

    it('should redirect /en/library/ to login instead of serving it', async () => {
      req.path = '/en/library/';
      req.url = '/en/library/?x=login';

      await run();

      expect(res.redirect).toHaveBeenCalledWith('/login?redirect=%2Fen%2Flibrary%2F%3Fx%3Dlogin');
      expect(next).not.toHaveBeenCalled();
    });

    it.each([
      ['/login', '/login?redirect=%2Fsome%2Fpage'],
      ['/setpassword/abc', '/setpassword/abc?login'],
      ['/api/public', '/api/public?login'],
      ['/api/recoverpassword', '/api/recoverpassword?login'],
    ])('should still allow the genuine allowed route %s with a query string', async (path, url) => {
      req.path = path;
      req.url = url;

      await run();

      expect(next).toHaveBeenCalled();
    });
  });
});
