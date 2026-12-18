import { AbstractUseCase } from '#api/core/libs/UseCase.js';
import { FileStorage } from '#api/core/application/contracts/FileStorage.js';
import { JobsDispatcher } from '#api/core/libs/queue/application/contracts/JobsDispatcher.js';
import { InputFile } from '#api/core/infrastructure/files/InputFile.js';
import { CsvImportsDataSource } from './application/contracts/CsvImportsDataSource.js';
import { UserRole } from '#shared/types/userSchema.js';
import { CsvImportDomain, ThesauriValuesCreation } from './domain/CsvImport.js';
import { CsvExtractUploadedZipJobHandler } from './infrastructure/jobHandlers/CsvExtractUploadedZipJobHandler.js';

type Deps = {
  csvImportsDS: CsvImportsDataSource;
  fileStorage: FileStorage;
  jobsDispatcher: JobsDispatcher;
};

const thesauriValuesCreationFor = (role: `${UserRole}`) =>
  role === UserRole.ADMIN ? ThesauriValuesCreation.Allowed : ThesauriValuesCreation.Rejected;

export type RegisterCsvImportInput = {
  template: string;
  file: InputFile;
  userId: string;
  userRole: `${UserRole}`;
};

export type RegisterCsvImportOutput = {
  id: string;
  status: 'queued';
  message: string;
};

export class CsvImportEntities extends AbstractUseCase<
  RegisterCsvImportInput,
  RegisterCsvImportOutput,
  Deps
> {
  async execute(input: RegisterCsvImportInput): Promise<RegisterCsvImportOutput> {
    const { originalname: originalFilename, mimetype: mimeType, size } = input.file.metadata;
    const templateId = input.template;

    const id = this.idGenerator.generate();
    const csvImport = CsvImportDomain.create({
      id,
      templateId,
      file: { originalName: originalFilename, mimeType, size },
      createdBy: input.userId,
      thesauriValuesCreation: thesauriValuesCreationFor(input.userRole),
    });

    const destination = `csv-imports/${id}`;
    const { filename } = input.file;
    await this.deps.fileStorage.storeContent(input.file.content, {
      type: 'customPath',
      destination,
      filename,
    });
    const csvImportWithStorage = CsvImportDomain.withStorage(
      csvImport,
      `${destination}/${filename}`
    );

    await this.transactionManager.run(async () => {
      await this.deps.csvImportsDS.insert(csvImportWithStorage);
      await this.deps.jobsDispatcher.dispatch(CsvExtractUploadedZipJobHandler, {
        userId: input.userId,
        importId: id,
      });
    });

    return {
      id,
      status: 'queued',
      message: 'Import registered and queued for processing.',
    };
  }
}
