import { ExternalCall, ExternalServiceError } from '#errors';
import { S3Error } from './S3Error.js';

/** A call to S3, with its failures in the terms the rest of the application knows. */
class S3Call {
  static async run<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await ExternalCall.to('s3', call);
    } catch (error) {
      throw error instanceof ExternalServiceError ? error : new S3Error(error);
    }
  }
}

export { S3Call };
