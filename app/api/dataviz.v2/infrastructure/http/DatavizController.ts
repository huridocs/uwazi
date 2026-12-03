import { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { ContractErrorResponder } from '#api/core/infrastructure/express/errors/ContractErrorResponder.js';
import { ErrorStatusMapping } from '#api/core/infrastructure/express/errors/ErrorStatusMapping.js';
import type { ErrorStatusMappings } from '#api/core/infrastructure/express/errors/ErrorStatusMapping.js';
import {
  DatavizDuplicateNameError,
  DatavizError,
  DatavizNotFoundError,
  DatavizProcessingError,
  DatavizQueryTimeoutError,
  DatavizSnapshotUnavailableError,
  DatavizUnauthorizedError,
} from '#api/dataviz.v2/domain/errors.js';

const statuses: ErrorStatusMappings = [
  [DatavizNotFoundError, 404],
  [DatavizUnauthorizedError, 401],
  [DatavizProcessingError, 503],
  [DatavizSnapshotUnavailableError, 503],
  [DatavizQueryTimeoutError, 503],
  [DatavizDuplicateNameError, 409],
];

/**
 * Answers dataviz errors itself instead of through `@MapErrors`: the editor and the public embeds
 * read a top-level `code`, which the error contract does not carry.
 */
abstract class DatavizController<RequestBody = any> extends AbstractController<RequestBody> {
  async handleAsync() {
    try {
      await super.handleAsync();
    } catch (error) {
      ErrorStatusMapping.assign(error, statuses);
      if (!(error instanceof DatavizError)) throw error;

      ContractErrorResponder.respond(error, {
        req: this.request,
        res: this.response,
        extend: ({ type }) => ({ code: type }),
      });
    }
  }
}

export { DatavizController };
