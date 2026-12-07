import { useState } from 'react';
import type { RowSelectionState } from '@tanstack/react-table';

const toSelection = (rows: { rowId: string }[]) => {
  const selection: RowSelectionState = {};
  for (const { rowId } of rows) selection[rowId] = true;
  return selection;
};

const selectionKey = (selection: RowSelectionState) => Object.keys(selection).sort().join(',');

const useTableInputState = <T extends { rowId: string }>(data: T[], initialSelection: T[]) => {
  const [dataState, setDataState] = useState(data);
  const [rowSelection, setRowSelection] = useState(() => toSelection(initialSelection));
  const nextSelection = toSelection(initialSelection);
  const initialSelectionKey = selectionKey(nextSelection);
  const [syncedInputs, setSyncedInputs] = useState({ data, initialSelectionKey });

  if (syncedInputs.data !== data || syncedInputs.initialSelectionKey !== initialSelectionKey) {
    setSyncedInputs({ data, initialSelectionKey });
    setDataState(data);
    setRowSelection(prev => (selectionKey(prev) === initialSelectionKey ? prev : nextSelection));
  }

  return { dataState, setDataState, rowSelection, setRowSelection };
};

export { useTableInputState };
