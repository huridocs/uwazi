import type { CliContext } from '../pipeline/CliContext.js';
import type { Middleware } from '../pipeline/Middleware.js';
import type { Route } from './Route.js';

/** What PostgreSQL raises when a replica cancels a query that blocks replaying the primary's changes. */
const RECOVERY_CONFLICT = '40001';

/**
 * The end of the pipeline: runs the route and stores its result for the presenter.
 *
 * A replica cancels a read that holds back replaying the primary's changes for too long. A route
 * reading one is run once more: the retry usually lands after the conflicting change is applied.
 */
class ControllerMiddleware implements Middleware {
  constructor(private readonly route: Route) {}

  async handle(context: CliContext, next: () => Promise<void>): Promise<void> {
    context.result = await this.runRoute(context.input);
    await next();
  }

  private async runRoute(input: unknown): Promise<unknown> {
    try {
      return await this.route.handle(input);
    } catch (error) {
      if (
        this.route.needs.database === 'replica' &&
        ControllerMiddleware.isRecoveryConflict(error)
      ) {
        return this.route.handle(input);
      }
      throw error;
    }
  }

  private static isRecoveryConflict(error: unknown): boolean {
    return (error as { code?: string } | undefined)?.code === RECOVERY_CONFLICT;
  }
}

export { ControllerMiddleware };
