import { Request, Response } from 'express';
import { Writable } from 'stream';
import { TestUtils } from '#api/common.v2/utils/Test.js';
import { tenants } from '#api/tenants/index.js';
import { ClientAbortedRequestError } from '#api/common.v2/errors/ClientAbortedRequestError.js';
import { FileContents } from '#api/core/domain/files/FileContents.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { ServeImageThumbnailFactory } from '../../factories/ServeImageThumbnailFactory.js';
import { DownloadThumbnailController } from '../DownloadThumbnailController.js';

type CreateSutProps = {
  requestAborted?: boolean;
  fileContents?: FileContents;
};

const createFailingFileContents = (error: Error) =>
  new FileContents(async function* fileData() {
    yield new Uint8Array(Buffer.from('partial data'));
    throw error;
  });

const createMockResponse = () => {
  const writableStream = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });

  (writableStream as any).setHeader = jest.fn();

  return writableStream as any as Response;
};

const createSut = (props?: CreateSutProps) => {
  const request = TestUtils.mockClass<Request>({
    params: { filename: 'thumbnail.jpg' },
    query: {},
    aborted: props?.requestAborted ?? false,
  });

  const response = createMockResponse();

  const file = {
    filename: 'thumbnail.jpg',
    originalname: 'thumbnail.jpg',
    isEntityFile: () => false,
  };

  jest.spyOn(ServeImageThumbnailFactory, 'default').mockReturnValue({
    execute: jest.fn().mockResolvedValue({
      status: 'ok',
      file,
      contents: props?.fileContents,
      contentType: 'image/jpeg',
      cache: 'default',
    }),
  } as any);

  jest.spyOn(tenants, 'current').mockReturnValue({ featureFlags: {} } as any);

  const sut = new DownloadThumbnailController({ request, response });

  return { sut, request, response };
};

describe('DownloadThumbnailController', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({});
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('pipeline error handling', () => {
    describe('when stream fails with ECONNRESET', () => {
      it('should throw ClientAbortedRequestError when request was aborted', async () => {
        const error: any = new Error('aborted');
        error.code = 'ECONNRESET';

        const { sut } = createSut({
          requestAborted: true,
          fileContents: createFailingFileContents(error),
        });

        await expect(sut.handleAsync()).rejects.toThrow(ClientAbortedRequestError);
      });

      it('should re-throw original error when request was NOT aborted', async () => {
        const error: any = new Error('aborted');
        error.code = 'ECONNRESET';

        const { sut } = createSut({
          requestAborted: false,
          fileContents: createFailingFileContents(error),
        });

        const promise = sut.handleAsync();

        await expect(promise).rejects.toThrow('aborted');
        await expect(promise).rejects.not.toThrow(ClientAbortedRequestError);

        try {
          await promise;
        } catch (e: any) {
          expect(e.code).toBe('ECONNRESET');
        }
      });
    });
  });
});
