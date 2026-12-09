/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class UserGroupNameExists extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({
      code: 'usergroup.duplicated_name',
      template: 'The group name "{name}" already exists',
      params: { name },
    });
  }
}

class DuplicateMemberIds extends ApplicationError<{ memberIds: string }> {
  constructor(memberIds: string[]) {
    super({
      code: 'usergroup.duplicate_member_ids',
      template: 'Duplicate member ids: {memberIds}',
      params: { memberIds: memberIds.join(', ') },
    });
  }
}

class UserGroupNotFound extends ApplicationError<{ id: string }> {
  constructor(id: string) {
    super({ code: 'usergroup.not_found', template: 'User group "{id}" not found', params: { id } });
  }
}

export { UserGroupNameExists, DuplicateMemberIds, UserGroupNotFound };
