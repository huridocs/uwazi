import { FileContents } from '#api/core/domain/files/FileContents.js';
import { FileContentsIO } from '#api/core/infrastructure/files/FileContentIO.js';
import { ImageThumbnailRejected } from '../../../domain/imageThumbnailErrors.js';
import { SharpImageThumbnailRenderer } from '../SharpImageThumbnailRenderer.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const BMP = Buffer.from(
  'Qk06AAAAAAAAADYAAAAoAAAAAQAAAAEAAAABABgAAAAAAAQAAAATCwAAEwsAAAAAAAAAAAAAAAD/AA==',
  'base64'
);

const contents = (bytes: Buffer) =>
  new FileContents(async function* data() {
    yield bytes;
  });

describe('SharpImageThumbnailRenderer', () => {
  const renderer = new SharpImageThumbnailRenderer(new FileContentsIO());
  const fileIO = new FileContentsIO();

  it('writes a jpeg for a png', async () => {
    const rendered = await renderer.render(contents(PNG));
    const jpeg = (await fileIO.toBuffer(rendered.contents)).getDataOrThrow();

    expect(jpeg.subarray(0, 2).toString('hex')).toBe('ffd8');
  });

  it('rejects a bmp the package cannot decode', async () => {
    await expect(renderer.render(contents(BMP))).rejects.toBeInstanceOf(ImageThumbnailRejected);
  });
});
