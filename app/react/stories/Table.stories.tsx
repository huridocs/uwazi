/* eslint-disable max-lines */
import React, { useRef, useState } from 'react';
import preview from '#storybook/preview';
import { storyExtend } from '#app/stories/storyExtend.js';
import { action } from 'storybook/actions';
import { Cell, createColumnHelper, SortingState } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Button, Table } from '#V2/Components/UI/index.js';
import { BasicData, DataWithGroups, basicData, dataWithGroups } from './table/fixtures.js';

type StoryProps = {
  columnType: string;
  tableData: any[];
  dnd?: { enable?: boolean; disableEditingGroups?: boolean };
  enableSelections?: boolean;
  defaultSorting?: SortingState;
  controlledSorting?: boolean;
  actionFn?: () => void;
  focusedRowId?: string;
};

const CustomDateCell = ({ cell }: { cell: Cell<TableFeatures, BasicData, number> }) => (
  <div className="text-white bg-alert-500">{cell.renderValue()}</div>
);

const ActionHeader = () => <span className="sr-only">Actions</span>;

const ActionCell = ({ cell }: { cell: Cell<TableFeatures, BasicData, any> }) => {
  const actionFn = cell.getContext().column.columnDef.meta?.action
    ? cell.getContext().column.columnDef.meta?.action!
    : () => {};

  return (
    <Button type="button" variant="ghost" onClick={() => actionFn(cell.row.id)}>
      Action
    </Button>
  );
};

const basicColumnHelper = createColumnHelper<TableFeatures, BasicData>();
const nestedColumnHelper = createColumnHelper<TableFeatures, DataWithGroups>();

const basicColumns = [
  basicColumnHelper.accessor('title', { header: 'Title' }),
  basicColumnHelper.accessor('description', { header: 'Description', enableSorting: false }),
  nestedColumnHelper.accessor('created', { header: 'Date added' }),
];

const nestedColumns = [
  nestedColumnHelper.accessor('title', { header: 'Title' }),
  nestedColumnHelper.accessor('description', { header: 'Description', enableSorting: false }),
  nestedColumnHelper.accessor('created', { header: 'Date added' }),
];

const getCustomColums = (actionFn?: () => any) => [
  basicColumnHelper.accessor('title', {
    header: 'Title',
    meta: { contentClassName: 'bg-gray-100 text-red-700' },
  }),
  basicColumnHelper.accessor('description', {
    enableSorting: false,
    header: 'Description',
    meta: { headerClassName: 'bg-blue-700 text-white' },
  }),
  basicColumnHelper.accessor('created', { header: 'Date added', cell: CustomDateCell }),
  basicColumnHelper.display({
    id: 'action',
    header: ActionHeader,
    cell: ActionCell,
    meta: { action: actionFn || action('accepted') },
  }),
];

const getColumns = (type: string, actionFn?: () => any) => {
  switch (type) {
    case 'nested':
      return nestedColumns;

    case 'custom':
      return getCustomColums(actionFn);

    default:
      return basicColumns;
  }
};

const StoryComponent = ({
  columnType,
  tableData,
  dnd,
  enableSelections,
  defaultSorting,
  actionFn,
  controlledSorting,
  focusedRowId,
}: StoryProps) => {
  const [dataState, setDataState] = useState(tableData);
  const [selected, setSelected] = useState({});
  const [tableInternalSorting, setTableInternalSorting] = useState<SortingState>([]);
  const currentDataState = useRef(tableData);
  const currentSelections = useRef({});
  const [itemCounter, setItemCounter] = useState(1);

  const columns = getColumns(columnType, actionFn);

  const actions = (
    <div className="flex gap-2">
      <Button
        variant="secondary"
        onClick={() => {
          setDataState([
            ...currentDataState.current,
            {
              rowId: `new-${itemCounter}`,
              title: `New item ${itemCounter}`,
              description: `Description for ${itemCounter}`,
              created: Date.now(),
            },
          ]);
          setItemCounter(itemCounter + 1);
        }}
      >
        Add new item
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          setDataState(currentDataState.current.slice(0, dataState.length - 1));
        }}
      >
        Remove last item
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          setDataState(tableData);
        }}
      >
        Reset data
      </Button>
      <Button
        variant="primary"
        onClick={() => {
          setDataState(currentDataState.current);
          setSelected(currentSelections.current);
        }}
      >
        Save changes
      </Button>
    </div>
  );

  return (
    <div className="tw-content">
      <div className="w-full">
        <Table
          data={dataState}
          columns={columns}
          defaultSorting={defaultSorting}
          onSelect={({ rows, selectedRows }) => {
            currentDataState.current = rows;
            currentSelections.current = selectedRows;
          }}
          onSort={({ rows, sortingState }) => {
            currentDataState.current = rows;
            setTableInternalSorting(sortingState);
          }}
          manualSorting={controlledSorting}
          dnd={dnd}
          enableSelections={enableSelections}
          focusedRowId={focusedRowId}
          header={
            <div className="flex flex-col gap-1 items-start">
              <h2 className="text-lg">Table heading</h2>
              <p>
                {tableInternalSorting.length
                  ? `Sorted by ${tableInternalSorting[0].id}`
                  : 'No sorting'}
              </p>
            </div>
          }
          actions={actions}
          footer={<p className="">My table footer</p>}
        />
      </div>
      <hr className="my-4" />
      <div data-testid="sorted-items">
        <h2>Row state:</h2>
        <div className="flex gap-2">{dataState.map(ds => `${ds.title} `)}</div>
      </div>
      <hr className="my-4" />
      <div data-testid="sorted-subrows">
        <h2>Subrow state:</h2>
        <div className="flex gap-2">
          {dataState.map((ds: DataWithGroups) =>
            ds.subRows?.map(subRow => (
              <span key={subRow.rowId}>
                |{ds.title} - {subRow.title}|
              </span>
            ))
          )}
        </div>
      </div>
      <hr className="my-4" />
      <div data-testid="selected-items">
        <h2>Selected rows:</h2>
        <div className="flex gap-2">
          {dataState
            .filter(ds => ds.rowId in selected)
            .map(ds => (
              <span key={ds.rowId}>{ds.title}</span>
            ))}
        </div>
      </div>
      <hr className="my-4" />
      <div data-testid="selected-subrows">
        <h2>Selected subRows:</h2>
        <div className="flex gap-2">
          {dataState.map((ds: DataWithGroups) =>
            ds.subRows
              ?.filter(subRow => subRow.rowId in selected)
              .map(subRow => <span key={subRow.rowId}>{subRow.title}</span>)
          )}
        </div>
      </div>
      {controlledSorting && (
        <>
          <hr className="my-4" />
          <div data-testid="controlled-sorting">
            <h2>Sorting state controlled externally:</h2>
            <p>
              {tableInternalSorting.length
                ? `Sorted by ${tableInternalSorting[0].id}`
                : 'No sorting'}
            </p>
          </div>
        </>
      )}
    </div>
  );
};

const meta = preview.type<{ args: StoryProps }>().meta({
  title: 'Components/Table',
  component: StoryComponent,
});

const Primary = meta.story({
  args: {
    dnd: { enable: true, disableEditingGroups: false },
    enableSelections: true,
    defaultSorting: undefined,
    tableData: basicData,
    columnType: 'basic',
    actionFn: undefined,
    controlledSorting: false,
    focusedRowId: undefined,
  },
  render: args => (
    <StoryComponent
      tableData={args.tableData}
      columnType={args.columnType}
      dnd={{ enable: args.dnd?.enable, disableEditingGroups: args.dnd?.disableEditingGroups }}
      enableSelections={args.enableSelections}
      defaultSorting={args.defaultSorting}
      actionFn={args.actionFn}
      controlledSorting={args.controlledSorting}
      focusedRowId={args.focusedRowId}
    />
  ),
});

const Basic = storyExtend(Primary, {
  args: {
    dnd: { enable: true, disableEditingGroups: false },
    enableSelections: true,
    defaultSorting: undefined,
    tableData: basicData,
    columnType: 'basic',
    sortingFn: undefined,
    actionFn: undefined,
    controlledSorting: false,
    focusedRowId: undefined,
  },
});

const BasicWithDisabledDnD = storyExtend(Primary, {
  args: {
    ...Basic.composed.args,
    tableData: [
      { ...basicData[0], disableRowDnD: true },
      { ...basicData[2], disableRowDnD: true },
      { ...basicData[1] },
      { ...basicData[3] },
      { ...basicData[4] },
    ],
  },
});

const Nested = storyExtend(Primary, {
  args: {
    ...Basic.composed.args,
    tableData: dataWithGroups,
    columnType: 'nested',
  },
});

const NestedWithDisabledDnD = storyExtend(Primary, {
  args: {
    ...Basic.composed.args,
    tableData: [
      { ...dataWithGroups[0], disableRowDnD: true },
      {
        ...dataWithGroups[1],
        subRows: dataWithGroups[1].subRows?.map(subRow => ({ ...subRow, disableRowDnD: true })),
        disableRowDnD: true,
      },
      { ...dataWithGroups[2] },
      { ...dataWithGroups[3] },
      { ...dataWithGroups[4] },
      { ...dataWithGroups[5] },
    ],
    columnType: 'nested',
  },
});

const Custom = storyExtend(Primary, {
  args: {
    ...Basic.composed.args,
    enableSelections: false,
    dnd: undefined,
    columnType: 'custom',
  },
});

export { Basic, BasicWithDisabledDnD, Nested, NestedWithDisabledDnD, Custom };
