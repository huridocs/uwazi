/* eslint-disable react/no-multi-comp */
import React from 'react';
import { Translate } from '#app/I18N/index.js';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Button, Pill } from '#app/V2/Components/UI/index.js';
import { ClientRelationshipType, Template } from '#app/apiResponseTypes.js';

type Relationships = ClientRelationshipType & { rowId: string };

interface TableRelationshipType extends Relationships {
  templates: Template[];
  disableRowSelection: boolean;
  translation: string;
}

const EditButton = ({
  cell,
  column,
}: CellContext<TableFeatures, TableRelationshipType, string>) => (
  <Button
    variant="ghost"
    onClick={() => column.columnDef.meta?.action?.(cell.row)}
    className="leading-4"
  >
    <Translate>Edit</Translate>
  </Button>
);

const TitleCell = ({
  cell,
  getValue,
}: CellContext<TableFeatures, TableRelationshipType, string>) => (
  <div className="flex gap-2 items-center">
    <span className="text-indigo-800">{cell.row.original.translation}</span>({getValue()})
  </div>
);

const templatesCells = ({
  cell,
}: CellContext<TableFeatures, TableRelationshipType, TableRelationshipType['templates']>) => (
  <div className="flex flex-wrap gap-2">
    {cell.getValue()?.map(template => (
      <div key={cell.id + template._id}>
        <Pill color="gray" className="whitespace-nowrap">
          <Translate context={template._id}>{template.name}</Translate>
        </Pill>
      </div>
    ))}
  </div>
);

const TitleHeader = () => <Translate>Label</Translate>;
const ActionHeader = () => <Translate>Action</Translate>;
const TemplateHeader = () => <Translate>Templates</Translate>;

const columnHelper = createColumnHelper<TableFeatures, TableRelationshipType>();
const columns = (actions: { edit: Function }) => [
  columnHelper.accessor('name', {
    id: 'name',
    header: TitleHeader,
    cell: TitleCell,
    enableSorting: true,
    meta: { headerClassName: 'w-1/2' },
  }),
  columnHelper.accessor('templates', {
    header: TemplateHeader,
    cell: templatesCells,
    enableSorting: false,
    meta: { headerClassName: 'w-1/2' },
  }),
  columnHelper.accessor('_id', {
    header: ActionHeader,
    cell: EditButton,
    enableSorting: false,
    meta: { action: actions.edit, headerClassName: 'w-0 text-center' },
  }),
];
export { EditButton, TitleHeader, TitleCell, columns };
export type { TableRelationshipType, Relationships };
