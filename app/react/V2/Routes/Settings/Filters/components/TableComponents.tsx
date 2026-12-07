/* eslint-disable react/no-multi-comp */
import React from 'react';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { useSetAtom } from 'jotai';
import { Translate } from '#app/I18N/index.js';
import { Button } from '#V2/Components/UI/index.js';
import { sidepanelAtom } from './sidepanelAtom.js';
import { Filter } from './helpers.js';

const columnHelper = createColumnHelper<TableFeatures, Filter>();

const TitleHeader = () => <Translate>Label</Translate>;
const ActionHeader = () => <Translate className="sr-only">Action</Translate>;

const Filters = ({ getValue }: CellContext<TableFeatures, Filter, string>) => (
  <div className="flex gap-2 items-center">{getValue()}</div>
);

const ActionCell = ({ cell, row }: CellContext<TableFeatures, Filter, any>) => {
  const action = cell.column.columnDef.meta?.action;
  const setAtom = useSetAtom(sidepanelAtom);

  if (row.originalSubRows) {
    return (
      <Button
        variant="secondary"
        className="leading-3"
        onClick={() => {
          if (action) {
            setAtom(row.original);
            action(true);
          }
        }}
      >
        <Translate>Edit</Translate>
      </Button>
    );
  }

  return undefined;
};

const createColumns = (setSidepanel: React.Dispatch<React.SetStateAction<boolean>>) => [
  columnHelper.accessor('name', {
    id: 'name',
    header: TitleHeader,
    cell: Filters,
    meta: { headerClassName: 'w-full' },
  }),
  columnHelper.display({
    id: 'action',
    header: ActionHeader,
    cell: ActionCell,
    enableSorting: false,
    meta: { action: setSidepanel },
  }),
];

export { createColumns };
