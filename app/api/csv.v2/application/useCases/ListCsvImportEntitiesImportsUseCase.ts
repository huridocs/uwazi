import { AbstractUseCase } from '#api/core/libs/UseCase.js';
import { CsvImportEntitiesImportsDataSource } from '../contracts/CsvImportEntitiesImportsDataSource.js';
import { CsvImportManagementPolicy, Requester } from '../services/CsvImportManagementPolicy.js';

type Deps = {
  csvImportEntitiesImportsDS: CsvImportEntitiesImportsDataSource;
};

type CsvImportEntitiesImportListRow = {
  id: string;
  canManage: boolean;
  status: string;
  templateId: string;
  file: {
    originalName: string;
    mimeType: string;
    size: number;
  };
  createdAt: number;
  updatedAt: number;
  progress?: {
    totalRows: number;
    processedRows: number;
    lastProcessedRow: number;
    batchSize: number;
  };
  stats?: {
    thesaurusValuesObserved?: number;
    thesaurusValuesCreated?: number;
    thesauriTouched?: number;
    relationshipValuesObserved?: number;
    relationshipValuesCreated?: number;
    entitiesCreated?: number;
    entitiesUpdated?: number;
    rowsProcessed?: number;
    rowsFailed?: number;
  };
  extraction?: {
    sourceType: 'zip' | 'csv';
    originalUploadSizeBytes: number;
    extractedFilesCount: number;
    totalFilesInZip?: number;
    files: Array<{
      filename: string;
      sizeBytes: number;
      compressedSizeBytes?: number;
    }>;
  };
  failure?: {
    message: string;
    retryable: boolean;
    at: number;
    stage: string;
    code?: string;
    issues?: Array<{
      reason: string;
      message: string;
      property?: string;
      columns?: string[];
    }>;
  };
};

type Input = {
  requester: Requester;
};

type Output = {
  rows: CsvImportEntitiesImportListRow[];
};

class ListCsvImportEntitiesImportsUseCase extends AbstractUseCase<Input, Output, Deps> {
  async execute(input: Input): Promise<Output> {
    const imports = await this.deps.csvImportEntitiesImportsDS.getAll();
    const rows = imports.map(csvImport => {
      const model = csvImport.toObject();
      return {
        id: model.id,
        canManage: CsvImportManagementPolicy.canManage(input.requester, csvImport),
        status: model.status,
        templateId: model.templateId,
        file: model.file,
        createdAt: model.createdAt,
        updatedAt: model.updatedAt,
        progress: model.progress,
        stats: model.stats,
        extraction: model.extraction,
        failure: model.failure
          ? {
              message: model.failure.message,
              retryable: model.failure.retryable,
              at: model.failure.at,
              stage: model.failure.stage,
              code: model.failure.code,
              ...(model.failure.issues ? { issues: model.failure.issues } : {}),
            }
          : undefined,
      };
    });

    return { rows };
  }
}

export { ListCsvImportEntitiesImportsUseCase };
export type { CsvImportEntitiesImportListRow, Output as ListCsvImportEntitiesImportsOutput };
