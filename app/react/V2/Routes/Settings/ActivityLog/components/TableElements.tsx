/* eslint-disable react/no-multi-comp */
import React from 'react';
import { DateTime } from 'luxon';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';

import { Pill, Button, Tooltip } from '#V2/Components/UI/index.js';
import type { PillColor } from '#V2/Components/UI/index.js';
import { Translate } from '#app/I18N/index.js';
import { ActivityLogSemanticType } from '#shared/types/activityLogEntryType.js';
import { LogEntry } from '../ActivityLogLoader.js';

const ActionHeader = () => <Translate>Action</Translate>;
const UserHeader = () => <Translate>User</Translate>;
const DescriptionHeader = () => <Translate>Description</Translate>;
const TimeHeader = () => <Translate>Timestamp</Translate>;

const columnHelper = createColumnHelper<TableFeatures, LogEntry>();
type Methods = 'CREATE' | 'UPDATE' | 'DELETE' | 'RAW' | 'MIGRATE' | 'WARNING';

const methodColors: Map<Methods, PillColor> = new Map([
  ['CREATE', 'green'],
  ['UPDATE', 'blue'],
  ['DELETE', 'red'],
  ['RAW', 'gray'],
  ['MIGRATE', 'primary'],
  ['WARNING', 'yellow'],
]);

const ActionPill = ({ action, className = '' }: { action: string; className?: string }) => {
  const color = methodColors.get(action as Methods) || 'gray';
  return (
    <Pill className={`${className || ''} `} color={color}>
      <Translate>{action}</Translate>
    </Pill>
  );
};
const ActionCell = ({ cell }: CellContext<TableFeatures, LogEntry, LogEntry['method']>) => (
  <ActionPill action={cell.row.original.semantic.action} />
);

const UserCell = ({ cell }: CellContext<TableFeatures, LogEntry, string>) => (
  <span className="text-ink">{cell.getValue()}</span>
);

const DescriptionCell = ({
  cell,
}: CellContext<TableFeatures, LogEntry, ActivityLogSemanticType>) => {
  const semanticData = cell.getValue();

  return (
    <div className="flex">
      <Tooltip
        className="max-w-lg max-h-64 min-w-20"
        content={
          <div className="flex-col">
            <div className="gap-4 w-full max-h-16">
              <Translate>Query</Translate>
              <span className="block overflow-hidden text-ellipsis">{cell.row.original.query}</span>
            </div>
            <div className="gap-4 w-full max-h-48">
              <Translate>Body</Translate>
              <span className="block overflow-hidden max-h-40 text-ellipsis">
                {cell.row.original.body}
              </span>
            </div>
          </div>
        }
      >
        {semanticData.action !== 'RAW' && (
          <div className="gap-x-2">
            {semanticData.description && (
              <>
                <Translate className="font-semibold">{semanticData.description}</Translate>&#58;
              </>
            )}
            {semanticData.name && <Translate>{semanticData.name}</Translate>}
            {semanticData.extra && <Translate>{semanticData.extra}</Translate>}
          </div>
        )}
        {semanticData.action === 'RAW' && (
          <div className="gap-x-2">
            <Translate className="font-semibold">{cell.row.original.method}</Translate>
            <Translate>{cell.row.original.url}</Translate>
          </div>
        )}
      </Tooltip>
    </div>
  );
};

const TimeCell =
  () =>
  ({ cell }: CellContext<TableFeatures, LogEntry, number>) => {
    const date = DateTime.fromMillis(cell.getValue());
    // Use locale user format for date
    const daysFormat = date.toLocaleString(DateTime.DATE_MED);
    const timeFormat = date.toLocaleString(DateTime.TIME_24_SIMPLE);
    return (
      <>
        <span className="font-semibold">{daysFormat}</span>
        <span className="font-medium">&nbsp;-&nbsp;{timeFormat}</span>
      </>
    );
  };

const ViewCell = ({ cell, column }: CellContext<TableFeatures, LogEntry, string>) => (
  <Button
    variant="ghost"
    className="leading-4"
    onClick={async () => column.columnDef.meta?.action?.(cell.row)}
  >
    <Translate>View</Translate>
  </Button>
);

const getActivityLogColumns = (setSelectedEntry: any) => [
  columnHelper.accessor('method', {
    header: ActionHeader,
    cell: ActionCell,
    meta: { headerClassName: 'text-center w-1/12' },
  }),
  columnHelper.accessor('username', {
    header: UserHeader,
    cell: UserCell,
    meta: { headerClassName: 'text-center w-2/12' },
  }),
  columnHelper.accessor('semantic', {
    header: DescriptionHeader,
    cell: DescriptionCell,
    enableSorting: false,
    meta: { headerClassName: 'text-center w-6/12' },
  }),
  columnHelper.accessor('time', {
    header: TimeHeader,
    cell: TimeCell(),
    meta: { headerClassName: 'text-center w-2/12' },
  }),
  columnHelper.accessor('_id', {
    header: () => null,
    cell: ViewCell,
    meta: {
      action: setSelectedEntry,
      headerClassName: 'sr-only invisible w-1/12 bg-(--color-theme-surface-muted)',
      contentClassName: 'text-center w-1/12',
    },
  }),
];

export { getActivityLogColumns, ActionPill };
