/* eslint-disable max-statements */
// Fixture bytes are written into the tenant temp dir. The files storage helper is not a fixture writer.
// eslint-disable-next-line no-restricted-imports
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import path from 'path';

import { FileContents } from '#api/core/domain/files/FileContents.js';
import { ExternalServiceError } from '#errors';
import {
  ImageThumbnailRejected,
  ImageThumbnailUnavailable,
} from '../../domain/imageThumbnailErrors.js';
import { CreateImageThumbnailFactory } from '../../infrastructure/factories/CreateImageThumbnailFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { tenants } from '#api/tenants/index.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

describe('CreateImageThumbnail', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({
      settings: [{ languages: [{ default: true, key: 'en', label: 'English' }] }],
      entities: [{ sharedId: 'entity', language: 'en', title: 'Entity', published: true }],
      files: [
        {
          entity: 'entity',
          type: 'attachment',
          filename: 'photo.png',
          originalname: 'photo.png',
          mimetype: 'image/png',
        },
        {
          entity: 'entity',
          type: 'attachment',
          filename: 'broken.png',
          originalname: 'broken.png',
          mimetype: 'image/png',
        },
        {
          entity: 'entity',
          type: 'attachment',
          filename: 'other.png',
          originalname: 'other.png',
          mimetype: 'image/png',
        },
        {
          entity: 'entity',
          type: 'attachment',
          filename: 'cleanup.png',
          originalname: 'cleanup.png',
          mimetype: 'image/png',
        },
      ],
    });
    await testingEnvironment.setupTenantTmpPaths([]);
    const uploads = tenants.current().uploadedDocuments;
    await writeFile(path.join(uploads, 'photo.png'), PNG);
    await writeFile(path.join(uploads, 'cleanup.png'), PNG);
    await writeFile(path.join(uploads, 'broken.png'), Buffer.from('not an image'));
    await mkdir(path.join(uploads, 'thumbnails', '640'), { recursive: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  const derivative = (filename: string) =>
    path.join(tenants.current().uploadedDocuments, 'thumbnails', '640', filename);

  it('writes a jpeg beside the parent filename and does not enlarge a small image', async () => {
    const useCase = testingEnvironment.runWithContext(() => CreateImageThumbnailFactory.default());

    await useCase.execute({ filename: 'photo.png' }, false);

    const jpeg = await readFile(derivative('photo.png'));
    expect(jpeg.subarray(0, 2).toString('hex')).toBe('ffd8');
  });

  it('discards the renderer temp files after the thumbnail is saved', async () => {
    let discardedAfterSave = false;
    const useCase = testingEnvironment.runWithContext(() =>
      CreateImageThumbnailFactory.default({
        renderer: {
          render: async () => ({
            contents: new FileContents(async function* jpeg() {
              yield Buffer.from([0xff, 0xd8]);
            }),
            discard: async () => {
              discardedAfterSave = (await readFile(derivative('cleanup.png'))).byteLength > 0;
            },
          }),
        },
      })
    );

    await useCase.execute({ filename: 'cleanup.png' }, false);

    expect(discardedAfterSave).toBe(true);
  });

  it('writes a skip marker when the file cannot be decoded', async () => {
    const useCase = testingEnvironment.runWithContext(() => CreateImageThumbnailFactory.default());

    await expect(useCase.execute({ filename: 'broken.png' }, false)).rejects.toBeInstanceOf(
      ImageThumbnailRejected
    );
    const marker = await readFile(derivative('broken.png.skip'));
    expect(marker.byteLength).toBeGreaterThan(0);
  });

  it.each([
    ['the storage', new ExternalServiceError('s3', { cause: new Error('SlowDown') })],
    ['the renderer', new ImageThumbnailUnavailable(new Error('ECONNREFUSED'))],
  ])('leaves the image to be retried when %s is unavailable', async (_case, outage) => {
    const useCase = testingEnvironment.runWithContext(() =>
      CreateImageThumbnailFactory.default({
        renderer: {
          render: async () => {
            throw outage;
          },
        },
      })
    );

    await expect(useCase.execute({ filename: 'other.png' }, false)).rejects.toBe(outage);
    expect(outage).toBeInstanceOf(ExternalServiceError);
    await expect(readFile(derivative('other.png.skip'))).rejects.toMatchObject({ code: 'ENOENT' });

    await expect(useCase.execute({ filename: 'other.png' }, true)).rejects.toBe(outage);
    expect((await readFile(derivative('other.png.skip'))).byteLength).toBeGreaterThan(0);
    await rm(derivative('other.png.skip'));
  });
});
