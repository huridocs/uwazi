import { BlankStateEmptyError } from '#api/infrastructure/blank_state/BlankStateEmptyError.js';
import { BackupNewerThanSchemaError } from '#api/infrastructure/tenant_backup/BackupNewerThanSchemaError.js';
import { MalformedManifestError } from '#api/infrastructure/tenant_backup/MalformedManifestError.js';
import { NotPostgresTenantError } from '#api/infrastructure/tenant_backup/NotPostgresTenantError.js';
import { PrematureEndOfStreamError } from '#api/infrastructure/tenant_backup/PrematureEndOfStreamError.js';
import { SchemaVersionMismatchError } from '#api/infrastructure/tenant_backup/SchemaVersionMismatchError.js';
import { TenantAlreadyHasDataError } from '#api/infrastructure/tenant_backup/TenantAlreadyHasDataError.js';
import { UnknownTableInManifestError } from '#api/infrastructure/tenant_backup/UnknownTableInManifestError.js';
import type { ErrorCategoryMappings } from '../errors/ErrorMapper.js';

/** Categories of the errors the backup and blank-state commands share. */
class BackupErrors {
  static readonly categories: ErrorCategoryMappings = [
    [BlankStateEmptyError, 'not_found'],
    [NotPostgresTenantError, 'conflict'],
    [TenantAlreadyHasDataError, 'conflict'],
    [BackupNewerThanSchemaError, 'validation'],
    [MalformedManifestError, 'validation'],
    [PrematureEndOfStreamError, 'validation'],
    [SchemaVersionMismatchError, 'validation'],
    [UnknownTableInManifestError, 'validation'],
  ];
}

export { BackupErrors };
