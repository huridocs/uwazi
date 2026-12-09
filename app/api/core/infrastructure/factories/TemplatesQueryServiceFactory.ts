import type { TemplatesQueryService } from '#api/core/infrastructure/template/TemplatesQueryService.js';
import { ExecutionContext } from '#api/core/libs/ExecutionContext.js';
import { getConnection } from '../mongodb/common/getConnectionForCurrentTenant.js';
import { MongoTemplatesDAO } from '../mongodb/template/MongoTemplatesDAO.js';
import { MongoTemplatesQueryService } from '../mongodb/template/MongoTemplatesQueryService.js';
import { PostgresTemplatesDAO } from '../postgresql/template/PostgresTemplatesDAO.js';
import { PostgresTemplatesQueryService } from '../postgresql/template/PostgresTemplatesQueryService.js';
import { TransactionManagerFactory } from './TransactionManagerFactory.js';

class TemplatesQueryServiceFactory {
  static default(): TemplatesQueryService {
    const tenant = ExecutionContext.currentTenant;

    if (tenant.featureFlags?.postgresCore) {
      return new PostgresTemplatesQueryService({
        dao: new PostgresTemplatesDAO({
          tenantId: tenant.name,
          pgTransactionManager: ExecutionContext.postgresTransactionManager,
          accessContext: ExecutionContext.accessContext,
        }),
      });
    }

    return new MongoTemplatesQueryService({
      dao: new MongoTemplatesDAO({
        db: getConnection(),
        transactionManager: ExecutionContext.getStore()
          ? ExecutionContext.transactionManager
          : TransactionManagerFactory.mongo(),
      }),
    });
  }
}

export { TemplatesQueryServiceFactory };
