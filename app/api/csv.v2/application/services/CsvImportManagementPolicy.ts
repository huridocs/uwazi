import { UserRole } from '#shared/types/userSchema.js';

type Requester = { id: string; role: `${UserRole}` };

class CsvImportManagementPolicy {
  /** Admins manage every import; editors only the ones they started. */
  static canManage(requester: Requester, csvImport: { createdBy: string }) {
    if (requester.role === UserRole.ADMIN) {
      return true;
    }
    return requester.role === UserRole.EDITOR && requester.id === csvImport.createdBy;
  }
}

export { CsvImportManagementPolicy };
export type { Requester };
