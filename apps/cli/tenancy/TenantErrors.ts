import { TenantConflict } from '#api/tenants/application/TenantConflict.js';
import { TenantStorageTaken } from '#api/tenants/application/TenantStorageTaken.js';
import { TenantVersionConflict } from '#api/tenants/application/TenantVersionConflict.js';
import { TenantNotFound } from '#api/tenants/application/errors.js';
import type { ErrorCategoryMappings } from '../errors/ErrorMapper.js';

/** Categories of the errors about the tenants themselves. */
class TenantErrors {
  static readonly categories: ErrorCategoryMappings = [
    [TenantNotFound, 'not_found'],
    [TenantConflict, 'conflict'],
    [TenantStorageTaken, 'conflict'],
    [TenantVersionConflict, 'conflict'],
  ];
}

export { TenantErrors };
