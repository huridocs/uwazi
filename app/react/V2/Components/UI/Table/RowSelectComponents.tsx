/* eslint-disable react/no-multi-comp */
import React, { useEffect, useRef } from 'react';
import { Row, Table, HeaderContext, RowData } from '@tanstack/react-table';
import type { TableFeatures } from './tableFeatures.js';
import { Translate } from '#app/I18N/index.js';
import { checkboxInputClassName } from '#V2/Components/Forms/Checkbox.js';
import { Tooltip } from '#V2/Components/UI/Tooltip.js';

const IndeterminateCheckboxRow = <
  T extends { rowId: string; disableRowSelection?: string | boolean | React.ReactNode },
>({
  row,
}: {
  row: Row<TableFeatures, T>;
}) => {
  const ref = useRef<HTMLInputElement>(null!);
  const checked = row.getIsSelected();
  const disabled = !row.getCanSelect();
  const onChange = row.getToggleSelectedHandler();
  const disableReason = row.original.disableRowSelection;

  const checkbox = (
    <input
      type="checkbox"
      ref={ref}
      className={checkboxInputClassName}
      disabled={disabled}
      onChange={onChange}
      key={row.id}
      id={row.id}
      checked={checked}
    />
  );

  return (
    <label>
      <Translate className="sr-only">Select</Translate>
      {disabled && typeof disableReason !== 'boolean' ? (
        <Tooltip content={<div className="w-40 text-xs text-ink-secondary">{disableReason}</div>}>
          <span>{checkbox}</span>
        </Tooltip>
      ) : (
        checkbox
      )}
    </label>
  );
};

const IndeterminateCheckboxHeader = <T extends RowData>({
  table,
  checkboxId = 'checkbox-header',
}: {
  table: Table<TableFeatures, T>;
  checkboxId?: string;
}) => {
  const ref = useRef<HTMLInputElement>(null!);
  const checked = table.getIsAllRowsSelected();
  const indeterminate = table.getIsSomeRowsSelected();
  const onChange = table.getToggleAllRowsSelectedHandler();

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = Boolean(indeterminate && !checked);
    }
  }, [indeterminate, checked]);

  return (
    <label>
      <Translate className="sr-only">Select all</Translate>
      <input
        type="checkbox"
        ref={ref}
        className={checkboxInputClassName}
        checked={checked}
        onChange={onChange}
        key={checkboxId}
        id={checkboxId}
      />
    </label>
  );
};

const IndeterminateCheckboxHeaderCell = <T extends RowData>({
  table,
  column,
}: HeaderContext<TableFeatures, T, unknown>) => {
  const checkboxId = column.columnDef.meta?.selectAllCheckboxId ?? 'checkbox-header';

  return <IndeterminateCheckboxHeader table={table} checkboxId={checkboxId} />;
};

export { IndeterminateCheckboxRow, IndeterminateCheckboxHeader, IndeterminateCheckboxHeaderCell };
