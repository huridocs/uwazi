/* eslint-disable max-classes-per-file */
import { ApplicationError, ExternalServiceError } from '#errors';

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

/** The renderer could not be reached or loaded. Worth retrying. */
class ImageThumbnailUnavailable extends ExternalServiceError {
  constructor(cause: Error) {
    super('image-thumbnails', { code: 'file.image_thumbnail_unavailable', cause });
  }
}

export { ImageThumbnailRejected, ImageThumbnailUnavailable };
