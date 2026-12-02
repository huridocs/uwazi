import { TransientFailure } from '#errors';

const failure = (props: object) => Object.assign(new Error('failed'), props);

describe('TransientFailure', () => {
  describe('is', () => {
    it.each([
      ['a refused connection', { code: 'ECONNREFUSED' }],
      ['a reset connection', { code: 'ECONNRESET' }],
      ['a host that was not found', { code: 'ENOTFOUND' }],
      ['a socket timeout', { code: 'ETIMEDOUT' }],
      ['a superagent timeout', { code: 'ECONNABORTED', errno: 'ETIME', timeout: 50 }],
      ['a fetch failure', { cause: { code: 'ECONNREFUSED' } }],
      ['a fetch connection timeout', { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } }],
      ['an aborted fetch or an AWS timeout', { name: 'TimeoutError' }],
      ['an Elasticsearch connection error', { name: 'ConnectionError' }],
      ['an Elasticsearch client with no node left', { name: 'NoLivingConnectionsError' }],
      ['a 500', { status: 500 }],
      ['a 503', { status: 503 }],
      ['a 429', { status: 429 }],
      ['an Elasticsearch 429', { statusCode: 429 }],
      ['an S3 503', { $metadata: { httpStatusCode: 503 } }],
    ])('should be true for %s', (_case, props) => {
      expect(TransientFailure.is(failure(props))).toBe(true);
    });

    it.each([
      ['a 400', { status: 400 }],
      ['a 404', { status: 404 }],
      ['an S3 403', { $metadata: { httpStatusCode: 403 } }],
      ['a missing local file', { code: 'ENOENT' }],
      ['any other error', {}],
    ])('should be false for %s', (_case, props) => {
      expect(TransientFailure.is(failure(props))).toBe(false);
    });

    it.each([undefined, null, 'ECONNREFUSED'])('should be false for %s', value => {
      expect(TransientFailure.is(value)).toBe(false);
    });
  });

  describe('retryAfterMs', () => {
    it.each([
      ['superagent', { response: { headers: { 'retry-after': '2' } } }],
      ['fetch', { headers: new Headers({ 'Retry-After': '2' }) }],
      ['Elasticsearch', { headers: { 'retry-after': '2' } }],
      ['S3', { $response: { headers: { 'retry-after': '2' } } }],
    ])('should read the seconds of the header from a %s error', (_client, props) => {
      expect(TransientFailure.retryAfterMs(failure(props))).toBe(2000);
    });

    it('should be undefined without a header, or with one that is not a number of seconds', () => {
      expect(TransientFailure.retryAfterMs(failure({}))).toBeUndefined();
      expect(TransientFailure.retryAfterMs(undefined)).toBeUndefined();
      expect(
        TransientFailure.retryAfterMs(failure({ headers: { 'retry-after': 'soon' } }))
      ).toBeUndefined();
    });
  });
});
