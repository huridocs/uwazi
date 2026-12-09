import { FileContents } from '#api/core/domain/files/FileContents.js';

interface RenderedImageThumbnail {
  contents: FileContents;
  discard(): Promise<void>;
}

interface ImageThumbnailRenderer {
  render(content: FileContents): Promise<RenderedImageThumbnail>;
}

export type { ImageThumbnailRenderer, RenderedImageThumbnail };
