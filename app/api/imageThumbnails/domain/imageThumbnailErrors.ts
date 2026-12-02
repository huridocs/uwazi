/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class ImageThumbnailRejected extends ApplicationError {
  constructor(cause: Error) {
    super({
      code: 'file.image_thumbnail_rejected',
      template: 'Cannot create an image thumbnail.',
      cause,
    });
  }
}

class ImageThumbnailUnavailable extends ApplicationError {
  constructor(cause: Error) {
    super({
      code: 'file.image_thumbnail_unavailable',
      template: 'Image thumbnail library is not available.',
      cause,
    });
  }
}

export { ImageThumbnailRejected, ImageThumbnailUnavailable };
