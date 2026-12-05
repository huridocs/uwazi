import React from 'react';
import { flushSync } from 'react-dom';
import type { Header, RowData } from '@tanstack/react-table';
import { t } from '#app/I18N/index.js';
import type { DataTableFeatures } from './dataTableFeatures.js';

const KEY_STEP_PX: Record<string, number> = { ArrowRight: 16, ArrowLeft: -16 };

interface ColumnResizeHandleProps<T extends RowData> {
  header: Header<DataTableFeatures, T, unknown>;
  width: number | undefined;
}

const ColumnResizeHandle = <T extends RowData>({ header, width }: ColumnResizeHandleProps<T>) => {
  const currentWidth = (handle: HTMLElement) =>
    width ?? Math.round(handle.parentElement?.getBoundingClientRect().width ?? 0);

  const setColumnWidth = (nextWidth: number) => {
    header.getContext().table.setColumnSizing(prev => ({
      ...prev,
      [header.column.id]: nextWidth,
    }));
  };

  const startResize = (
    event: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>
  ) => {
    if (width === undefined) flushSync(() => setColumnWidth(currentWidth(event.currentTarget)));
    header.getResizeHandler()(event);
  };

  const resizeWithKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = KEY_STEP_PX[event.key];
    if (!step) return;
    event.preventDefault();
    const direction = header.getContext().table.options.columnResizeDirection === 'rtl' ? -1 : 1;
    setColumnWidth(
      Math.max(
        header.column.columnDef.minSize ?? 0,
        currentWidth(event.currentTarget) + step * direction
      )
    );
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-valuenow={width}
      aria-valuemin={header.column.columnDef.minSize}
      aria-label={t('System', 'Resize column', null, false)}
      onMouseDown={startResize}
      onTouchStart={startResize}
      onKeyDown={resizeWithKeyboard}
      onDoubleClick={() => header.column.resetSize()}
      className={`absolute -end-3 top-0 z-10 h-full w-3 cursor-col-resize touch-none select-none outline-none after:absolute after:inset-y-2 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:rounded-full after:bg-(--color-theme-accent-primary) hover:after:opacity-100 focus-visible:after:opacity-100 ${header.column.getIsResizing() ? 'after:opacity-100' : 'after:opacity-0'}`}
    />
  );
};

export { ColumnResizeHandle };
