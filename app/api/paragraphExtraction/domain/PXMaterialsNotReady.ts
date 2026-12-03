import { PXErrorCode } from './PXValidationError.js';

/** What to extract from may still arrive. Native, so that the queue retries the job. */
class PXMaterialsNotReady extends Error {
  readonly code: PXErrorCode;

  constructor(code: PXErrorCode, message: string) {
    super(message);
    this.name = 'PXMaterialsNotReady';
    this.code = code;
  }
}

export { PXMaterialsNotReady };
