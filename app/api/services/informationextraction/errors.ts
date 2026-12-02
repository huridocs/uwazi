/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class ExtractorNotFound extends Error {
  constructor(extractorId: string) {
    super(`Extractor with ID ${extractorId} not found.`);
  }
}

class ModelNotReadyError extends ApplicationError<{ extractorId: string }> {
  constructor(extractorId: string) {
    super({
      code: 'MODEL_NOT_READY',
      template: 'Model for extractor with ID {extractorId} is not ready.',
      params: { extractorId },
    });
  }
}

export { ExtractorNotFound, ModelNotReadyError };
