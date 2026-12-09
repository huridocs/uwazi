import React, { useMemo } from 'react';
import { FolderIcon } from '@heroicons/react/24/outline';
import { useAtom, useAtomValue } from 'jotai';
import { Translate } from '#app/I18N/index.js';
import { localeAtom } from '#V2/atoms/index.js';
import { BlankState } from '#V2/Components/UI/BlankState.js';
import { DataTable, EntityTypeChip, type DataTableColumn } from '#V2/Components/UI/index.js';
import {
  metadataDisplayPresets,
  type DisplayContext,
} from '#V2/Components/Metadata/display/index.js';
import { TemplateLabel } from '#V2/Components/Metadata/Components/index.js';
import type { LibrarySearchHit } from '#shared/types/librarySearch.js';
import { libraryFacetIcon } from '#V2/services/search/libraryFacetIcon.js';
import { EntityTitle } from '#V2/Routes/Entity/Components/shared/EntityTitle.js';
import { LibraryLinks } from '../LibraryLinks.js';
import { RestrictedMark } from '../RestrictedMark.js';
import { LibraryTableCell } from '../LibraryTableCell.js';
import { formatLibraryTableDate, libraryTableCellValue } from '../libraryTableCellValue.js';
import { effectiveLibrarySort, nextLibrarySort } from '../librarySort.js';
import { columnWidthKey, type LibraryTableColumnDef } from '../libraryTableColumns.js';
import { libraryColumnWidthsAtom } from '../libraryColumnWidthsAtom.js';
import type { LibraryViewerProps } from './types.js';

type LibraryTableRow = LibrarySearchHit & { rowId: string };

type TableViewerProps = LibraryViewerProps;

const columnHeader = (column: LibraryTableColumnDef) =>
  column.translationContext ? (
    <Translate context={column.translationContext}>{column.label}</Translate>
  ) : (
    <Translate>{column.label}</Translate>
  );

type RenderLibraryTableCellArgs = {
  row: LibraryTableRow;
  column: LibraryTableColumnDef;
  displayContext: DisplayContext;
  onFocusProperty?: (sharedId: string, fieldKey: string) => void;
};

const renderLibraryTableCell = ({
  row,
  column,
  displayContext,
  onFocusProperty,
}: RenderLibraryTableCellArgs) => {
  if (column.id === 'title') {
    return (
      <span className="flex min-w-0 items-center gap-2 overflow-visible">
        <EntityTypeChip templateId={row.template} />
        <EntityTitle icon={libraryFacetIcon(row.icon)} className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="truncate font-medium text-ink" title={row.title}>
              {row.title}
            </span>
            <RestrictedMark published={row.published} />
          </span>
        </EntityTitle>
      </span>
    );
  }
  if (column.id === 'template') {
    return <TemplateLabel templateId={row.template} variant="tag" />;
  }
  if (column.id === 'creationDate' || column.id === 'editDate') {
    return (
      <LibraryTableCell
        text={formatLibraryTableDate(
          column.id === 'editDate' ? row.editDate : row.creationDate,
          displayContext
        )}
        className="tabular-nums text-ink-tertiary"
      />
    );
  }
  const formatted = libraryTableCellValue(column.type, row.metadata?.[column.id], {
    ...displayContext,
    inheritedType: column.inheritedType,
  });
  if (formatted.links?.length) {
    return <LibraryLinks links={formatted.links} />;
  }
  return (
    <LibraryTableCell
      text={formatted.text}
      interactive={formatted.interactive}
      onClick={() => onFocusProperty?.(row.sharedId, column.id)}
    />
  );
};

const TableViewer = ({
  rows,
  selectedIds = [],
  onSelect,
  sort,
  order = 'desc',
  onSortChange,
  onFocusProperty,
  tableColumns = [],
  tableDensity = 'compact',
}: TableViewerProps) => {
  const locale = useAtomValue(localeAtom) || 'en';
  const [columnWidths, setColumnWidths] = useAtom(libraryColumnWidthsAtom);
  const displayContext = useMemo(
    () => ({ ...metadataDisplayPresets.compact, locale, omitFileText: true }),
    [locale]
  );

  const data = useMemo<LibraryTableRow[]>(
    () => rows.map(row => ({ ...row, rowId: row.sharedId })),
    [rows]
  );

  const columns = useMemo<DataTableColumn<LibraryTableRow>[]>(
    () =>
      tableColumns.map(column => ({
        id: columnWidthKey(column),
        header: columnHeader(column),
        width: column.width,
        align: column.align,
        sortKey: column.sortKey,
        cell: row => renderLibraryTableCell({ row, column, displayContext, onFocusProperty }),
      })),
    [displayContext, onFocusProperty, tableColumns]
  );

  const sortState = { key: effectiveLibrarySort(sort), dir: order };

  if (rows.length === 0) {
    return (
      <BlankState
        icon={<FolderIcon className="h-8 w-8 text-ink-muted" />}
        title={<Translate>No entities found</Translate>}
        description={<Translate>Try a different search or clear filters.</Translate>}
      />
    );
  }

  return (
    <div
      data-testid="library-table"
      className="h-full min-h-0"
      onMouseDown={event => {
        if (event.shiftKey) {
          event.preventDefault();
        }
      }}
    >
      <DataTable
        columns={columns}
        data={data}
        density={tableDensity}
        selectedRowIds={selectedIds}
        rowSelectId={row => row.sharedId}
        onRowClick={(row, event) =>
          onSelect(row.sharedId, {
            shiftKey: event.shiftKey,
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
          })
        }
        sort={sortState}
        onSort={
          onSortChange
            ? key => {
                const column = tableColumns.find(entry => entry.sortKey === key);
                const next = nextLibrarySort(sort || '', order, {
                  sort: key,
                  propertyType: column?.type,
                });
                onSortChange(next.sort, next.order);
              }
            : undefined
        }
        columnResize={{ widths: columnWidths, onChange: setColumnWidths }}
        virtualize
        stickyHeader
      />
    </div>
  );
};

export type { TableViewerProps };
export { TableViewer };
