import type { ServerApiClient } from '#api-client';
import type { User } from '#shared/contracts/Users.js';
import { ApiError } from '#shared/apiClient/ApiError.js';
import type { UserSchema } from '#shared/types/userType.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { UsersService } from '../contracts/UsersService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

const mapCurrentUser = (user: UserSchema): User => ({
  _id: user._id?.toString(),
  username: user.username,
  role: user.role,
  email: user.email,
  groups: user.groups?.map(group => ({
    _id: group._id?.toString?.() ?? String(group._id),
    name: group.name,
  })),
  using2fa: user.using2fa,
  accountLocked: user.accountLocked,
});

const createServerUsersService = (api: ServerApiClient): UsersService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<User[]>> => {
    try {
      const users = await api.users.getAll();
      return [users, undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  getCurrent: async (): Promise<ApiResponse<User>> => {
    try {
      const user = await api.users.getCurrent();
      if (!user || !('_id' in user) || !user._id) {
        return [
          undefined as never,
          new ApiError('Unauthorized', {
            kind: 'http',
            status: 401,
            code: 'UNAUTHORIZED',
          }),
        ];
      }

      return [mapCurrentUser(user as UserSchema), undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  upsert: async () => notImplemented<unknown>(),

  delete: async () => notImplemented<unknown>(),

  unlockAccount: async () => notImplemented<unknown>(),

  requestPasswordReset: async () => notImplemented<unknown>(),

  reset2FA: async () => notImplemented<unknown>(),

  get2FASecret: async () => notImplemented(),

  enable2FA: async () => notImplemented<unknown>(),
});

export { createServerUsersService };
