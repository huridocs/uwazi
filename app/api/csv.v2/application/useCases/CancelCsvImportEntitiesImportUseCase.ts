import { AbstractUseCase } from '#api/core/libs/UseCase.js';
import { V1WebSocketsWrapper } from '#api/core/infrastructure/services/V1WebSocketsWrapper.js';
import { tenants } from '#api/tenants/tenantContext.js';
import { CsvImportStatus } from '../../domain/CsvImport.js';
import { CsvImportEntitiesImportsDataSource } from '../contracts/CsvImportEntitiesImportsDataSource.js';
import { CsvImportManagementPolicy, Requester } from '../services/CsvImportManagementPolicy.js';
import { CsvImportNotManageableError } from '../services/CsvImportNotManageableError.js';

type Deps = {
  csvImportEntitiesImportsDS: CsvImportEntitiesImportsDataSource;
  sockets: V1WebSocketsWrapper;
};

type Input = {
  id: string;
  requester: Requester;
};

type Output = {
  id: string;
  status: string;
  cancelled: boolean;
};

const TERMINAL_STATUSES = new Set<string>([
  CsvImportStatus.Cancelled,
  CsvImportStatus.Completed,
  CsvImportStatus.ImportEntitiesDone,
  CsvImportStatus.Failed,
]);

class CancelCsvImportEntitiesImportUseCase extends AbstractUseCase<Input, Output, Deps> {
  constructor(deps: Deps) {
    super(deps);
  }

  private async getManageableImport(input: Input) {
    const csvImport = (
      await this.deps.csvImportEntitiesImportsDS.getById(input.id)
    ).getDataOrThrow();

    if (!CsvImportManagementPolicy.canManage(input.requester, csvImport)) {
      throw new CsvImportNotManageableError(csvImport.id);
    }

    return csvImport;
  }

  async execute(input: Input): Promise<Output> {
    const csvImport = await this.getManageableImport(input);

    if (csvImport.status === CsvImportStatus.Cancelled) {
      return { id: csvImport.id, status: csvImport.status, cancelled: true };
    }

    if (TERMINAL_STATUSES.has(csvImport.status)) {
      return { id: csvImport.id, status: csvImport.status, cancelled: false };
    }

    await this.deps.csvImportEntitiesImportsDS.cancel(input.id);
    const refreshed = (
      await this.deps.csvImportEntitiesImportsDS.getById(input.id)
    ).getDataOrThrow();

    if (refreshed.status === CsvImportStatus.Cancelled) {
      this.deps.sockets.emitToTenantAdminsAndEditors(
        tenants.current().name,
        'csvImport:import:cancelled',
        {
          importId: refreshed.id,
        }
      );
    }

    return {
      id: refreshed.id,
      status: refreshed.status,
      cancelled: refreshed.status === CsvImportStatus.Cancelled,
    };
  }
}

export { CancelCsvImportEntitiesImportUseCase };
