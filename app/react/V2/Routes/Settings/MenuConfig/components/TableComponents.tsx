/* eslint-disable react/no-multi-comp */
import React from 'react';
import { Translate } from '#app/I18N/index.js';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Button } from '#V2/Components/UI/index.js';
import { Link } from '../shared.js';

const EditButton = ({ cell, column }: CellContext<TableFeatures, Link, string>) => (
  <Button
    variant="ghost"
    onClick={() => column.columnDef.meta?.action?.(cell.row)}
    className="leading-4"
  >
    <Translate>Edit</Translate>
  </Button>
);

const TitleCell = ({ getValue }: CellContext<TableFeatures, Link, string>) => (
  <div className="flex gap-2 items-center">
    <Translate context="Menu">{getValue()}</Translate>
  </div>
);

const TitleHeader = () => <Translate>Label</Translate>;
const URLHeader = () => <Translate>URL</Translate>;
const ActionHeader = () => <Translate className="sr-only">Action</Translate>;

const columnHelper = createColumnHelper<TableFeatures, any>();
const columns = (actions: { edit: Function }) => [
  columnHelper.accessor('title', {
    id: 'title',
    header: TitleHeader,
    cell: TitleCell,
    enableSorting: false,
    meta: { headerClassName: 'w-6/12' },
  }),
  columnHelper.accessor('url', {
    header: URLHeader,
    enableSorting: false,
    meta: { headerClassName: 'w-6/12' },
  }),
  columnHelper.accessor('key', {
    header: ActionHeader,
    cell: EditButton,
    enableSorting: false,
    meta: { action: actions.edit },
  }),
];
export { EditButton, TitleHeader, URLHeader, TitleCell, columns };
