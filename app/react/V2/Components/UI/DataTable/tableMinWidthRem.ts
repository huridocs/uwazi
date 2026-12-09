import type { DataTableColumn } from './types.js';

const DEFAULT_COLUMN_REM = 9;
const GAP_REM = 0.75;
const PADDING_REM = 2;

const parseColumnWidthRem = (width?: string): number => {
  if (!width) return DEFAULT_COLUMN_REM;
  const minmaxMin = width.match(/minmax\(\s*([\d.]+)rem/i);
  if (minmaxMin) {
    const rem = parseFloat(minmaxMin[1]);
    return Number.isNaN(rem) ? DEFAULT_COLUMN_REM : rem;
  }
  if (!width.endsWith('rem')) return DEFAULT_COLUMN_REM;
  const rem = parseFloat(width);
  return Number.isNaN(rem) ? DEFAULT_COLUMN_REM : rem;
};

const columnsRem = <T>(columns: DataTableColumn<T>[]) =>
  columns.reduce((sum, column) => sum + parseColumnWidthRem(column.width), 0);

const spacingRem = (columnCount: number) => Math.max(columnCount - 1, 0) * GAP_REM + PADDING_REM;

const tableMinWidthRem = <T>(columns: DataTableColumn<T>[]): number =>
  columnsRem(columns) + spacingRem(columns.length);

const resizedTableMinWidth = <T>(
  columns: DataTableColumn<T>[],
  widths: Record<string, number>
): string => {
  const unsized = columns.filter(column => widths[column.id] === undefined);
  const resizedPx = columns.reduce((sum, column) => sum + (widths[column.id] ?? 0), 0);
  return `calc(${columnsRem(unsized) + spacingRem(columns.length)}rem + ${resizedPx}px)`;
};

export { tableMinWidthRem, resizedTableMinWidth };
