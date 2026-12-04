/* eslint-disable react/no-multi-comp */
import React, { MouseEventHandler } from 'react';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import { Button, Pill } from '#app/V2/Components/UI/index.js';
import { t, Translate } from '#app/I18N/index.js';
import { Tooltip } from '#V2/Components/UI/Tooltip.js';
import { User, Group } from '../types.js';

const userColumns = createColumnHelper<TableFeatures, User>();
const groupColumns = createColumnHelper<TableFeatures, Group>();

const UsernameHeader = () => <Translate>Username</Translate>;
const GroupNameHeader = () => <Translate>Name</Translate>;
const ProtectionHeader = () => <Translate>Protection</Translate>;
const RoleHeader = () => <Translate>Role</Translate>;
const GroupsHeader = () => <Translate>Group</Translate>;
const MembersHeader = () => <Translate>Members</Translate>;
const ActionHeader = () => <Translate className="sr-only">Action</Translate>;

const ProtectionPill = ({ cell }: CellContext<TableFeatures, User, User['using2fa']>) => {
  if (cell.getValue()) {
    return (
      <Pill color="green" className="whitespace-nowrap">
        <Translate>Password + 2fa</Translate>
      </Pill>
    );
  }
  return (
    <Pill color="gray">
      <Translate>Password</Translate>
    </Pill>
  );
};

const RolePill = ({ cell }: CellContext<TableFeatures, User, User['role']>) => {
  const value = cell.getValue();
  return (
    <div className="whitespace-nowrap">
      <Pill color={value === 'admin' ? 'primary' : 'gray'}>
        <Translate>{value}</Translate>
      </Pill>
    </div>
  );
};

const MembersPill = ({ cell }: CellContext<TableFeatures, Group, Group['members']>) => (
  <div className="flex flex-wrap gap-2">
    {cell.getValue().map(member => (
      <div key={member.username}>
        <Pill color="gray">{member.username}</Pill>
      </div>
    ))}
  </div>
);

const GroupsPill = ({ cell }: CellContext<TableFeatures, User, User['groups']>) => (
  <div className="flex flex-wrap gap-2">
    {cell.getValue()?.map(group => (
      <div key={cell.id + group._id}>
        <Pill color="gray" className="whitespace-nowrap">
          {group.name}
        </Pill>
      </div>
    ))}
  </div>
);

const UsernameCell = ({ cell }: CellContext<TableFeatures, User, User['username']>) => {
  const userIsBlocked = cell.row.original.accountLocked;
  return (
    <div className="flex gap-1 items-start">
      <span className={userIsBlocked ? 'text-error-800' : ''}>{cell.getValue()}</span>
      {userIsBlocked && (
        <Tooltip content={t('System', 'Account locked', null, false)}>
          <LockClosedIcon className="w-4 cursor-pointer text-error-600" />
        </Tooltip>
      )}
    </div>
  );
};

const EditButton = ({ onClick }: { onClick: MouseEventHandler }) => (
  <Button variant="ghost" onClick={onClick} className="leading-4">
    <Translate>Edit</Translate>
  </Button>
);

const EditUserButton = ({ cell }: CellContext<TableFeatures, User, any>) => {
  const selectedUser = cell.row.original;
  return <EditButton onClick={() => cell.column.columnDef.meta?.action?.(selectedUser)} />;
};

const EditUserGroupButton = ({ cell }: CellContext<TableFeatures, Group, any>) => {
  const selectedUserGroup = cell.row.original;
  return <EditButton onClick={() => cell.column.columnDef.meta?.action?.(selectedUserGroup)} />;
};

const getUsersColumns = (editButtonAction: (user: User) => void) => [
  userColumns.accessor('username', {
    header: UsernameHeader,
    cell: UsernameCell,
    meta: { headerClassName: 'w-1/3' },
  }),
  userColumns.accessor('using2fa', {
    header: ProtectionHeader,
    cell: ProtectionPill,
    meta: { headerClassName: 'w-0' },
  }),
  userColumns.accessor('role', {
    header: RoleHeader,
    cell: RolePill,
    meta: { headerClassName: 'w-0' },
  }),
  userColumns.accessor('groups', {
    header: GroupsHeader,
    cell: GroupsPill,
    meta: { headerClassName: 'w-2/3' },
  }),
  userColumns.display({
    id: '1',
    header: ActionHeader,
    cell: EditUserButton,
    meta: { action: editButtonAction },
    enableSorting: false,
  }),
];

const getGroupsColumns = (editButtonAction: (group: Group) => void) => [
  groupColumns.accessor('name', {
    header: GroupNameHeader,
    meta: { headerClassName: 'w-1/4' },
  }),
  groupColumns.accessor('members', {
    header: MembersHeader,
    cell: MembersPill,
    enableSorting: false,
    meta: { headerClassName: 'w-3/4' },
  }),
  groupColumns.display({
    id: '1',
    header: ActionHeader,
    cell: EditUserGroupButton,
    meta: { action: editButtonAction },
    enableSorting: false,
  }),
];

export { getUsersColumns, getGroupsColumns };
