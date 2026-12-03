import { FileNotFound } from '#api/core/domain/files/errors.js';
import type { ErrorStatusMappings } from '#api/core/infrastructure/express/errors/ErrorStatusMapping.js';
import { FileIsNotADocument } from '../../application/errors/FileIsNotADocument.js';
import { OcrAlreadyActive } from '../../application/errors/OcrAlreadyActive.js';
import { OcrLanguageNotSupported } from '../../application/errors/OcrLanguageNotSupported.js';
import { OcrNotEnabled } from '../../application/errors/OcrNotEnabled.js';
import { OcrServiceUnavailable } from '../../application/errors/OcrServiceUnavailable.js';

/** The statuses the OCR endpoints have always answered for the errors their use cases raise. */
class OcrErrorStatuses {
  static readonly mappings: ErrorStatusMappings = [
    [OcrNotEnabled, 404],
    [FileNotFound, 404],
    [FileIsNotADocument, 400],
    [OcrAlreadyActive, 409],
    [OcrLanguageNotSupported, 422],
    [OcrServiceUnavailable, 503],
  ];
}

export { OcrErrorStatuses };
