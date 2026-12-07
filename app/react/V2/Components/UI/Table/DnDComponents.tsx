/* eslint-disable react/no-multi-comp */
/* eslint-disable react/jsx-props-no-spreading */
import React, { CSSProperties, useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { flexRender, Row } from '@tanstack/react-table';
import type { TableFeatures } from './tableFeatures.js';
import { Translate } from '#app/I18N/index.js';
import { TableRow } from './Table.js';

const dndHoverClass = 'dnd-hover-shadow';
const childIndicatorClass = 'dnd-child-shadow';

const inactiveGradientStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  transform: 'translate(-50%,-50%)',
  width: '16px',
  height: '80%',
  background:
    'radial-gradient(circle, var(--color-theme-accent-supporting) 25%, transparent 26%) 0% 0% / 8px 10px',
};

const activeGradientStyle: CSSProperties = {
  ...inactiveGradientStyle,
  background:
    'radial-gradient(circle, var(--color-theme-accent-primary) 25%, transparent 26%) 0% 0% / 8px 10px',
};

const getSytles = (expanded: boolean, isOver: boolean, isDndDisable: boolean) => {
  const expandedGroupStyles = expanded
    ? 'bg-warm border-border hover:bg-parchment hover:border-border'
    : '';
  const dndHoverStyles = isOver && !isDndDisable ? dndHoverClass : '';
  return `${expandedGroupStyles} ${dndHoverStyles}`;
};

const RowDragHandleCell = <T extends TableRow<T>>({ row }: { row: Row<TableFeatures, T> }) => {
  const { attributes, listeners, isDragging } = useSortable({
    id: row.id,
  });

  const [handlerStyle, setHandlerStyle] = useState(inactiveGradientStyle);

  const canExpand = row.originalSubRows;
  const expanded = row.getIsExpanded();

  useEffect(() => {
    if (canExpand && expanded && isDragging) {
      row.toggleExpanded();
    }
  }, [isDragging, canExpand, expanded, row]);

  if (row.original.disableRowDnD) {
    return (
      <span className="sr-only">
        <Translate>Empty</Translate>
      </span>
    );
  }

  return (
    <button
      {...attributes}
      {...listeners}
      onMouseEnter={() => {
        setHandlerStyle(activeGradientStyle);
      }}
      onMouseLeave={() => {
        setHandlerStyle(inactiveGradientStyle);
      }}
      type="button"
      style={isDragging ? activeGradientStyle : handlerStyle}
      className={`${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
    >
      <span className="sr-only">
        <Translate>Drag row</Translate>
      </span>
    </button>
  );
};

const DraggableRow = <T extends TableRow<T>>({
  row,
  colSpan,
  groupColumnIndex,
  dndEnabled,
  rowClassName = '',
}: {
  row: Row<TableFeatures, T>;
  colSpan: number;
  groupColumnIndex: number;
  dndEnabled: boolean;
  rowClassName?: string;
}) => {
  const expanded = row.getIsExpanded();
  const { disableRowDnD = false } = row.original;
  const isEmpty = row.originalSubRows?.length === 0;
  const isChild = row.depth > 0;

  const { transform, setNodeRef, isDragging, isOver } = useSortable({
    id: row.id,
  });

  const { setNodeRef: dropNoderef, isOver: isOverDropzone } = useSortable({
    id: `${row.id}-dropzone`,
  });

  const draggingStyles: CSSProperties = {
    transformOrigin: 'left',
    transform: CSS.Transform.toString({
      x: 0,
      y: transform?.y || 0,
      scaleX: 0.7,
      scaleY: 0.7,
    }),
    cursor: 'grabbing',
    zIndex: 1,
    position: 'relative',
    opacity: 0.9,
    outline: 'rgb(81 69 205) solid 4px',
    backgroundColor: 'var(--color-theme-surface-raised)',
  };

  const rowStyles = getSytles(expanded, isOver, disableRowDnD);

  return (
    <>
      <tr
        ref={setNodeRef}
        className={`border-b transition-colors hover:bg-(--color-theme-surface-warm) ${rowStyles} ${rowClassName}`}
        style={{
          ...(isDragging ? draggingStyles : undefined),
          color: 'var(--color-theme-text-primary)',
          borderColor: 'color-mix(in srgb, var(--color-theme-border-default) 40%, transparent)',
        }}
      >
        {row.getAllCells().map((cell, index) => (
          <td
            key={cell.id}
            className={`relative px-4 py-2 ${cell.column.columnDef.meta?.contentClassName || ''} ${isChild && groupColumnIndex === index ? childIndicatorClass : ''}`}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        ))}
      </tr>

      {isEmpty && expanded && (
        <tr
          ref={dropNoderef}
          className={`border-b transition-colors ${isOverDropzone ? dndHoverClass : ''}`}
          style={{
            color: 'var(--color-theme-text-primary)',
            borderColor: 'color-mix(in srgb, var(--color-theme-border-default) 40%, transparent)',
          }}
        >
          <td className="px-4 py-3 text-sm italic text-ink-secondary" colSpan={colSpan}>
            {dndEnabled ? (
              <Translate>Empty group. Drop here to add</Translate>
            ) : (
              <Translate>This group is empty</Translate>
            )}
          </td>
        </tr>
      )}
    </>
  );
};

const DnDHeader = () => <Translate className="sr-only">Empty</Translate>;

export { RowDragHandleCell, DraggableRow, DnDHeader };
