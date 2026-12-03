import { z } from 'zod';
import { UserRole } from '#api/core/domain/user/User.js';
import { LazyModule } from '../../routing/LazyModule.js';
import type { Route } from '../../routing/Route.js';
import type { CreatedUserOutput } from '../contracts.js';
import type { CreateUserCliInput } from '../controllers/CreateUserController.js';

class CreateUserRoute implements Route<CreateUserCliInput, CreatedUserOutput> {
  readonly command = ['users', 'create'];

  readonly describe = 'Create a user in a tenant';

  readonly tenancy = 'single';

  readonly needs = { redis: false, sessions: false };

  readonly request = z
    .object({
      username: z.string(),
      email: z.string(),
      role: z.nativeEnum(UserRole),
      groups: z.array(z.string()).default([]).describe('User group ids'),
      welcomeEmail: z.boolean().default(true).describe('Queue the welcome email'),
    })
    .strict();

  readonly fieldMap = { assignedGroupIds: 'groups' };

  readonly errors = new LazyModule(
    async () => (await import('../UserErrors.js')).UserErrors.categories
  );

  private readonly controller = new LazyModule(
    async () => import('../controllers/CreateUserController.js')
  );

  async handle(input: CreateUserCliInput): Promise<CreatedUserOutput> {
    const { CreateUserController } = await this.controller.get();
    return CreateUserController.handle(input);
  }
}

export { CreateUserRoute };
