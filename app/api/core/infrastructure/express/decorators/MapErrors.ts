import type { AbstractController } from '#api/common.v2/infrastructure/AbstractController.js';
import { ErrorStatusMapping } from '../errors/ErrorStatusMapping.js';
import type { ErrorStatusMappings } from '../errors/ErrorStatusMapping.js';

/**
 * Decides the HTTP status of the contract errors this endpoint can throw. Errors not listed keep
 * their class default (ValidationError 422, ApplicationError 400, ExternalServiceError 503).
 * Place it first so it also sees what the other decorators throw.
 *
 * @example
 * @MapErrors([[UserNotFound, 404], [UsernameExists, 409]])
 */
export function MapErrors(mappings: ErrorStatusMappings) {
  return function decorate(
    _target: AbstractController,
    _propertyKey: string,
    descriptor: PropertyDescriptor
  ): PropertyDescriptor {
    const handle = descriptor.value as (this: AbstractController) => Promise<void>;

    return {
      ...descriptor,
      async value(this: AbstractController) {
        try {
          return await handle.call(this);
        } catch (error) {
          ErrorStatusMapping.assign(error, mappings);
          throw error;
        }
      },
    };
  };
}
