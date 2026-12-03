import { ApplicationError } from '#errors';
import { OcrStatus } from '../OcrStatus.js';

/** Job only. @untranslated */
class InvalidOcrTransition extends ApplicationError<{
  recordId: string;
  action: string;
  from: string;
}> {
  constructor(recordId: string, from: OcrStatus, action: string) {
    super({
      code: 'ocr.invalid_transition',
      template: 'Ocr record "{recordId}" cannot {action} while {from}',
      params: { recordId, action, from },
    });
  }
}

export { InvalidOcrTransition };
