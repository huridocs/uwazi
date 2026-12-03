/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

export class DuplicateGrantError extends ApplicationError {
  constructor() {
    super({
      code: 'entity_access_policy.duplicate_grant_error',
      template: 'Access grants must be unique per refId',
    });
  }
}

export class EntityAccessPolicyNotFoundError extends ApplicationError<{ sharedId: string }> {
  constructor(sharedId: string) {
    super({
      code: 'entity_access_policy.not_found_error',
      template: "EntityAccessPolicy for sharedId '{sharedId}' does not exist.",
      params: { sharedId },
    });
  }
}
