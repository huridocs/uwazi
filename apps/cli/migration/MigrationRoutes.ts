import type { Route } from '../routing/Route.js';
import { CutoverToPostgresRoute } from './routes/CutoverToPostgresRoute.js';

/** `uwazi cutover-to-postgres` */
class MigrationRoutes {
  static all(): Route[] {
    return [new CutoverToPostgresRoute()];
  }
}

export { MigrationRoutes };
