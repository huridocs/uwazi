import { EmailInUse, UserNotFound, UsernameExists } from '#api/core/domain/user/errors.js';
import { BlankStateEmptyError } from '#api/infrastructure/blank_state/BlankStateEmptyError.js';
import { BackupNewerThanSchemaError } from '#api/infrastructure/tenant_backup/BackupNewerThanSchemaError.js';
import { MalformedManifestError } from '#api/infrastructure/tenant_backup/MalformedManifestError.js';
import { NotPostgresTenantError } from '#api/infrastructure/tenant_backup/NotPostgresTenantError.js';
import { PrematureEndOfStreamError } from '#api/infrastructure/tenant_backup/PrematureEndOfStreamError.js';
import { SchemaVersionMismatchError } from '#api/infrastructure/tenant_backup/SchemaVersionMismatchError.js';
import { TenantAlreadyHasDataError } from '#api/infrastructure/tenant_backup/TenantAlreadyHasDataError.js';
import { UnknownTableInManifestError } from '#api/infrastructure/tenant_backup/UnknownTableInManifestError.js';
import { TenantConflict } from '#api/tenants/application/TenantConflict.js';
import { TenantStorageTaken } from '#api/tenants/application/TenantStorageTaken.js';
import { TenantVersionConflict } from '#api/tenants/application/TenantVersionConflict.js';
import { SettingsVersionConflict } from '#api/core/application/settings/SettingsVersionConflict.js';
import { UpdateSettingsRoute } from '../settings/routes/UpdateSettingsRoute.js';
import { TenantNotFound } from '#api/tenants/application/errors.js';
import { CliApplication } from '../CliApplication.js';
import { ExitCode } from '../errors/ExitCode.js';
import { ImportTenantRoute } from '../db/routes/ImportTenantRoute.js';
import { RestoreBlankStateRoute } from '../db/blank-state/routes/RestoreBlankStateRoute.js';
import { RegisterTenantRoute } from '../tenants/routes/RegisterTenantRoute.js';
import { UpdateUserRoute } from '../users/routes/UpdateUserRoute.js';
import { MemoryStream } from '../testing/MemoryStream.js';

const run = async (errors: unknown, error: Error) => {
  const stderr = new MemoryStream();
  const app = new CliApplication({
    routes: [
      {
        ...new RegisterTenantRoute(),
        command: ['fail'],
        request: new RestoreBlankStateRoute().request,
        errors: errors as UpdateUserRoute['errors'],
        handle: async () => {
          throw error;
        },
      },
    ],
    connections: { open: async () => {}, close: async () => {} },
    stdout: new MemoryStream(),
    stderr,
    env: { NODE_ENV: 'test' },
  });
  const exitCode = await app.run(['fail']);
  return { exitCode, category: JSON.parse(stderr.text).error.category };
};

const users = new UpdateUserRoute().errors;
const backups = new ImportTenantRoute().errors;
const blankState = new RestoreBlankStateRoute().errors;
const settings = new UpdateSettingsRoute().errors;

describe('CLI error categories', () => {
  it.each([
    [new TenantNotFound('a'), undefined, 'not_found', ExitCode.NotFound],
    [new TenantConflict('a'), undefined, 'conflict', ExitCode.Conflict],
    [new TenantStorageTaken('index', 'a', 'b'), undefined, 'conflict', ExitCode.Conflict],
    [new TenantVersionConflict('a', 1), undefined, 'conflict', ExitCode.Conflict],
    [new SettingsVersionConflict(1), settings, 'conflict', ExitCode.Conflict],
    [new UserNotFound('a'), users, 'not_found', ExitCode.NotFound],
    [new UsernameExists('a'), users, 'conflict', ExitCode.Conflict],
    [new EmailInUse('a'), users, 'conflict', ExitCode.Conflict],
    [new BlankStateEmptyError(), blankState, 'not_found', ExitCode.NotFound],
    [new NotPostgresTenantError('a'), backups, 'conflict', ExitCode.Conflict],
    [new TenantAlreadyHasDataError('a'), backups, 'conflict', ExitCode.Conflict],
    [new BackupNewerThanSchemaError(2, 1), backups, 'validation', ExitCode.Validation],
    [MalformedManifestError.notJson(), backups, 'validation', ExitCode.Validation],
    [new PrematureEndOfStreamError('a'), backups, 'validation', ExitCode.Validation],
    [new SchemaVersionMismatchError(2, 1), backups, 'validation', ExitCode.Validation],
    [new UnknownTableInManifestError('a'), backups, 'validation', ExitCode.Validation],
  ])('should categorise %s', async (error, errors, category, exitCode) => {
    expect(await run(errors, error)).toEqual({ category, exitCode });
  });
});
