/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

/** Job only. @untranslated */
class ImageThumbnailRejected extends ApplicationError {
  constructor(cause: Error) {
    super({
      code: 'file.image_thumbnail_rejected',
      template: 'Cannot create an image thumbnail.',
      cause,
    });
  }
}

/** Job only. @untranslated */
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
