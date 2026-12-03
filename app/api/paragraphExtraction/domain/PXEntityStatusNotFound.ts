import { ApplicationError } from '#errors';

class PXEntityStatusNotFound extends ApplicationError<{ status: string; entityStatusId: string }> {
  constructor(status: string, entityStatusId: string) {
    super({
      code: 'ENTITY_STATUS_NOT_FOUND',
      template:
        "Cannot change status to '{status}' of a EntityStatus that does not exist. entityStatusId: {entityStatusId}",
      params: { status, entityStatusId },
    });
  }
}

export { PXEntityStatusNotFound };
