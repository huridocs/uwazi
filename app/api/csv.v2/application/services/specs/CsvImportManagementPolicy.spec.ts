import { UserRole } from '#shared/types/userSchema.js';
import { CsvImportManagementPolicy } from '../CsvImportManagementPolicy.js';

const csvImport = { createdBy: 'owner' };

describe('CsvImportManagementPolicy', () => {
  it.each([
    { requester: { id: 'owner', role: UserRole.EDITOR }, expected: true },
    { requester: { id: 'someone-else', role: UserRole.EDITOR }, expected: false },
    { requester: { id: 'someone-else', role: UserRole.ADMIN }, expected: true },
    { requester: { id: 'owner', role: UserRole.COLLABORATOR }, expected: false },
  ])(
    'should decide that a $requester.role who is $requester.id can manage it: $expected',
    ({ requester, expected }) => {
      expect(CsvImportManagementPolicy.canManage(requester, csvImport)).toBe(expected);
    }
  );
});
