import type { ServerApiClient } from '#api-client';
import type { UserGroup } from '#shared/contracts/UserGroups.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { UserGroupsService } from '../contracts/UserGroupsService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

const createServerUserGroupsService = (api: ServerApiClient): UserGroupsService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<UserGroup[]>> => {
    try {
      const groups = await api.userGroups.getAll();
      return [groups as UserGroup[], undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  upsert: async () => notImplemented<unknown>(),

  delete: async () => notImplemented<unknown>(),
});

export { createServerUserGroupsService };
