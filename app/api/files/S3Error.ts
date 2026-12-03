import { S3ServiceException } from '@aws-sdk/client-s3';

/** S3 refused what we asked. When it is S3 that is failing, it is an `ExternalServiceError`. */
class S3Error extends Error {
  constructor(cause: S3ServiceException) {
    super(cause.message, { cause });
  }

  get originalError() {
    return this.cause as S3ServiceException;
  }
}

export { S3Error };
