import { ApplicationError } from '#errors';

type StorageType = 'local' | 's3';

/** Only jobs, sync and the external services read through `storage`. @untranslated */
export class FileNotFound extends ApplicationError<{ filename: string; storage: StorageType }> {
  readonly filename: string;

  readonly storage: StorageType;

  constructor(filename: string, storage: StorageType) {
    super({
      code: 'file.not_found_in_storage',
      template: 'File {filename} not found in {storage} storage',
      params: { filename, storage },
    });
    this.filename = filename;
    this.storage = storage;
  }
}
