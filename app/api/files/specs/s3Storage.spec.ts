import { S3Client } from '@aws-sdk/client-s3';
import { ExternalServiceError } from '#errors';
import { S3Storage, S3Error } from '../S3Storage.js';

const s3Failure = (props: object) => Object.assign(new Error('Mock S3 Error'), props);

const storageFailingWith = (error: Error) =>
  new S3Storage({
    send: async () => {
      throw error;
    },
  } as unknown as S3Client);

const operations: [string, (storage: S3Storage) => Promise<any>][] = [
  ['get', async storage => storage.get('some_key')],
  ['head', async storage => storage.head('some_key')],
  ['upload', async storage => storage.upload('some_key', Buffer.from('test'))],
  ['delete', async storage => storage.delete('some_key')],
  ['list', async storage => storage.list('some_prefix')],
];

describe('s3Storage error handling', () => {
  describe.each(operations)('%s', (_name, operation) => {
    it.each([
      ['it fails on its side', { $metadata: { httpStatusCode: 500 } }],
      ['it cannot be reached', { code: 'ECONNREFUSED' }],
    ])('should report S3 as unavailable when %s', async (_case, props) => {
      const cause = s3Failure(props);
      const error = await operation(storageFailingWith(cause)).catch(e => e);

      expect(error).toBeInstanceOf(ExternalServiceError);
      expect(error.service).toBe('s3');
      expect(error.cause).toBe(cause);
    });

    it('should keep the original error in an S3Error for anything else', async () => {
      const cause = s3Failure({ $metadata: { httpStatusCode: 403 } });
      const error = await operation(storageFailingWith(cause)).catch(e => e);

      expect(error).toBeInstanceOf(S3Error);
      expect(error.originalError).toBe(cause);
    });
  });
});
