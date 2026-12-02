import { z } from 'zod';
import { UserRole } from '#api/core/domain/user/User.js';
import { LazyModule } from '../../routing/LazyModule.js';
import type { Route } from '../../routing/Route.js';
import type { UpdatedUserOutput } from '../contracts.js';
import type { UpdateUserCliInput } from '../controllers/UpdateUserController.js';
import { UserReference } from '../UserReference.js';

class UpdateUserRoute implements Route<UpdateUserCliInput, UpdatedUserOutput> {
  readonly command = ['users', 'update'];

  readonly describe = 'Change a user; omitted fields stay as they are';

  readonly tenancy = 'single';

  readonly needs = { redis: false, sessions: false };

  readonly request = z
    .object({
      ...UserReference.shape,
      newUsername: z.string().optional(),
      email: z.string().optional(),
      role: z.nativeEnum(UserRole).optional(),
      groups: z.array(z.string()).optional().describe('User group ids'),
    })
    .strict()
    .superRefine(UserReference.refine);

  /** `username` in domain errors is the new one: the user is named by `username` | `id`. */
  readonly fieldMap = { username: 'newUsername', assignedGroupIds: 'groups' };

  readonly errors = new LazyModule(
    async () => (await import('../UserErrors.js')).UserErrors.categories
  );

  private readonly controller = new LazyModule(
    async () => import('../controllers/UpdateUserController.js')
  );

  async handle(input: UpdateUserCliInput): Promise<UpdatedUserOutput> {
    const { UpdateUserController } = await this.controller.get();
    return UpdateUserController.handle(input);
  }
}

export { UpdateUserRoute };
