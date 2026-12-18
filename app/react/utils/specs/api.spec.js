/**
 * @jest-environment jsdom
 */
import backend from 'fetch-mock';
import { APIURL } from '#app/config.js';
import { store } from '#app/store.js';
import { RequestParams } from '#app/utils/RequestParams.js';
import { loadingProgressBar as loadingBar } from '#app/App/LoadingProgressBar.js';
import * as notifyActions from '#app/Notifications/actions/notificationsActions.js';

const mockRedirect = jest.fn();

jest.mock('#app/I18N', () => {
  const mockT = jest.fn((_context, key, text) => text || key);
  return {
    t: mockT,
    Translate: ({ children }) => children,
    __mockT: mockT,
  };
});

import { api } from '#app/utils/api.js';
import * as I18N from '#app/I18N/index.js';

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  redirect: jest.fn().mockImplementation(path => mockRedirect(path)),
}));

describe('api', () => {
  const validationErrorResponse = {
    status: 422,
    body: {
      error: 'validation failed',
      validations: [
        {
          instancePath: ".metadata['prop1']",
          message: 'should be string',
        },
        {
          instancePath: ".metadata['prop2']",
          message: 'is too long',
        },
      ],
    },
  };

  beforeEach(() => {
    spyOn(loadingBar, 'start');
    spyOn(loadingBar, 'done');
    spyOn(store, 'dispatch');
    spyOn(notifyActions, 'notify').and.returnValue('notify action');
    I18N.t.mockClear();
    I18N.t.mockImplementation((_context, key, text) => text || key);
    backend.restore();
    backend
      .get(`${APIURL}test_get`, JSON.stringify({ method: 'GET' }))
      .get(`${APIURL}test_get?key=value`, JSON.stringify({ method: 'GET' }))
      .post(`${APIURL}test_post`, JSON.stringify({ method: 'POST' }))
      .delete(`${APIURL}test_delete?data=delete`, JSON.stringify({ method: 'DELETE' }))
      .get(`${APIURL}badrequest`, { status: 400, body: { error: 'cannot process' } })
      .get(`${APIURL}unauthorized`, { status: 401, body: {} })
      .get(`${APIURL}notfound`, { status: 404, body: {} })
      .get(`${APIURL}conflict`, { status: 409, body: { error: 'conflict error' } })
      .get(`${APIURL}error_url`, { status: 500, body: { requestId: '1234' } })
      .get(`${APIURL}network_error`, {
        throws: new TypeError('Failed to fetch'),
      })
      .get(`${APIURL}unknown_error`, { throws: new Error('some error') })
      .post(`${APIURL}test_payload_too_large_error`, {
        status: 500,
        body: { error: 'PayloadTooLargeError: request entity too large at readStream' },
      })
      .post(`${APIURL}elastic_index_error`, {
        status: 500,
        body: { error: 'ERROR Failed to index documents: id1' },
      })
      .post(`${APIURL}validation_error`, validationErrorResponse)
      .post(`${APIURL}unprocessable_entity`, {
        status: 422,
        body: { error: 'unprocessable entity' },
      })
      .get(`${APIURL}error_without_validations`, {
        status: 422,
        body: { error: 'Unauthorized' },
      })
      .get(`${APIURL}error_translatable`, {
        status: 500,
        body: { error: 'Some error message' },
      })
      .get(`${APIURL}contract_error`, {
        status: 400,
        body: {
          error: 'User abc not found',
          prettyMessage: 'User abc not found',
          type: 'user.not_found',
          message: 'User {id} not found',
          params: { id: 'abc' },
        },
      })
      .get(`${APIURL}contract_conflict`, {
        status: 409,
        body: {
          error: 'The page abc changed',
          prettyMessage: 'The page abc changed',
          type: 'page.version_conflict',
          message: 'The page {id} changed',
          params: { id: 'abc' },
        },
      })
      .get(`${APIURL}error_default_case`, {
        status: 403,
        body: { error: 'Access denied' },
      });
  });

  afterEach(() => {
    backend.restore();
    jest.clearAllMocks();
  });

  describe('GET', () => {
    it('should prefix url with config api url', async () => {
      const response = await api.get('test_get');
      expect(response.json.method).toBe('GET');
    });

    it('should start and end the loading bar', async () => {
      await api.get('test_get');
      expect(loadingBar.done).toHaveBeenCalled();
      expect(loadingBar.start).toHaveBeenCalled();
    });

    it('should add headers and data as query string', async () => {
      const requestParams = new RequestParams(
        { key: 'value' },
        { header: 'value', header2: 'value2' }
      );
      await api.get('test_get', requestParams);

      expect(backend.calls()[0][1].headers.header).toBe('value');
      expect(backend.calls()[0][1].headers.header2).toBe('value2');
    });
  });

  describe('POST', () => {
    it('should prefix url with config api url', async () => {
      const requestParams = new RequestParams(
        { key: 'value' },
        { header: 'value', header2: 'value2' }
      );
      const response = await api.post('test_post', requestParams);

      expect(backend.calls()[0][1].body).toBe(JSON.stringify({ key: 'value' }));
      expect(backend.calls()[0][1].headers.header).toBe('value');
      expect(backend.calls()[0][1].headers.header2).toBe('value2');
      expect(response.json.method).toBe('POST');
    });

    it('should start and end the loading bar', async () => {
      const promise = api.post('test_post', {});
      expect(loadingBar.start).toHaveBeenCalled();

      await promise;
      expect(loadingBar.done).toHaveBeenCalled();
    });
  });

  describe('DELETE', () => {
    it('should prefix url with config api url', async () => {
      const requestParams = new RequestParams(
        { data: 'delete' },
        { header: 'value', header2: 'value2' }
      );
      const response = await api.delete('test_delete', requestParams);

      expect(response.json.method).toBe('DELETE');
      expect(backend.calls()[0][1].headers.header).toBe('value');
      expect(backend.calls()[0][1].headers.header2).toBe('value2');
    });

    it('should start and end the loading bar', async () => {
      const requestParams = new RequestParams(
        { data: 'delete' },
        { header: 'value', header2: 'value2' }
      );
      const promise = api.delete('test_delete', requestParams);
      expect(loadingBar.start).toHaveBeenCalled();

      await promise;
      expect(loadingBar.done).toHaveBeenCalled();
    });
  });

  function testNotificationDisplayed(message, type = 'danger') {
    expect(store.dispatch).toHaveBeenCalledWith('notify action');
    expect(notifyActions.notify).toHaveBeenCalledWith(message, type);
  }

  async function testErrorHandling(endpoint, errorCallback) {
    try {
      await api.get(endpoint);
      fail('should throw error');
    } catch (e) {
      errorCallback(e);
    }
  }

  describe('error handling', () => {
    describe('400', () => {
      it('should notify as danger', async () => {
        await testErrorHandling('badrequest', () => {
          testNotificationDisplayed('cannot process', 'danger');
        });
      });
    });

    describe('401', () => {
      const assign = jest.fn();
      const originalLocation = window.location;

      beforeEach(() => {
        assign.mockClear();
        delete window.location;
        window.location = { pathname: '/', search: '', hash: '', assign };
      });

      afterAll(() => {
        window.location = originalLocation;
      });

      it('should redirect the site root to login', async () => {
        await testErrorHandling('unauthorized', () => {
          expect(mockRedirect).toHaveBeenCalledWith('/login');
          expect(assign).toHaveBeenCalledWith('/login');
        });
      });

      it('should keep the page the reader was on', async () => {
        window.location.pathname = '/en/library/';
        window.location.search = '?q=some-search';
        await testErrorHandling('unauthorized', () => {
          expect(assign).toHaveBeenCalledWith(
            '/login?redirect=%2Fen%2Flibrary%2F%3Fq%3Dsome-search'
          );
        });
      });
    });

    describe('404', () => {
      it('should redirect to login', async () => {
        await testErrorHandling('notfound', () => {
          expect(mockRedirect).toHaveBeenCalledWith('/404');
        });
      });
    });

    describe('409 (Conflict)', () => {
      it('should notify as a warning, not danger', async () => {
        await testErrorHandling('conflict', () => {
          testNotificationDisplayed('conflict error', 'warning');
        });
      });
    });

    describe('when request return a server error', () => {
      const requestError = [
        ['elastic_index_error', 'Failed to index documents: id1 '],
        [
          'validation_error',
          "validation failed:  .metadata['prop1'] should be string, .metadata['prop2'] is too long",
        ],
        ['unprocessable_entity', 'unprocessable entity'],
      ];

      it.each(requestError)('should notify the error with this message', async (url, message) => {
        const requestParams = new RequestParams({ key: 'test' }, { header: 'value' });
        try {
          await api.post(url, requestParams);
          fail('should throw error');
        } catch (_) {
          testNotificationDisplayed(message, 'danger');
        }
      });
    });

    describe('network error', () => {
      it('should notify that server is unreachable', async () => {
        await testErrorHandling('network_error', () => {
          testNotificationDisplayed('Could not reach server. Please try again later.');
        });
      });
    });

    describe('unknown error', () => {
      it('should show generic error message', async () => {
        await testErrorHandling('unknown_error', () => {
          testNotificationDisplayed('An error occurred');
        });
      });
    });

    describe('error translation', () => {
      it('should translate error when no validations', async () => {
        await testErrorHandling('error_without_validations', () => {
          expect(I18N.t).toHaveBeenCalledWith('System', 'Unauthorized', null, false);
          testNotificationDisplayed('Unauthorized', 'danger');
        });
      });

      it('should translate error when no pattern matches', async () => {
        await testErrorHandling('error_translatable', () => {
          expect(I18N.t).toHaveBeenCalledWith('System', 'Some error message', null, false);
          // When translation returns same value (no translation found), falls back to generic message
          expect(I18N.t).toHaveBeenCalledWith('System', 'An error has occurred', null, false);
        });
      });

      it('should translate an error of the contract by its type, filling in its params', async () => {
        await testErrorHandling('contract_error', () => {
          expect(I18N.t).toHaveBeenCalledWith(
            'System',
            'user.not_found',
            'User {id} not found',
            false
          );
          testNotificationDisplayed('User abc not found', 'danger');
        });
      });

      it('should translate a conflict of the contract by its type', async () => {
        await testErrorHandling('contract_conflict', () => {
          expect(I18N.t).toHaveBeenCalledWith(
            'System',
            'page.version_conflict',
            'The page {id} changed',
            false
          );
          testNotificationDisplayed('The page abc changed', 'warning');
        });
      });

      it('should translate error in default case', async () => {
        await testErrorHandling('error_default_case', () => {
          expect(I18N.t).toHaveBeenCalledWith('System', 'Access denied', null, false);
          testNotificationDisplayed('Access denied', 'danger');
        });
      });
    });

    it('should notify the user', async () => {
      await testErrorHandling('error_url', () => {
        testNotificationDisplayed(
          'An error has occurred, it has been logged with request id #1234.'
        );
      });
    });

    it('should end the loading bar', async () => {
      await testErrorHandling('error_url', () => {
        expect(loadingBar.done).toHaveBeenCalled();
      });
    });
  });
});
