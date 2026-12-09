import { GetUserGroupsController } from '#api/core/infrastructure/express/userGroups/GetUserGroupsController.js';

import type { UserGroupsResponse } from '../../application/contracts/UserGroups.js';
import type { ControllerInvoker } from '../ControllerInvoker.js';

class UserGroupsClient {
  constructor(private readonly invoker: ControllerInvoker) {}

  async getAll() {
    return this.invoker.invoke<UserGroupsResponse>(GetUserGroupsController);
  }
}

export { UserGroupsClient };
