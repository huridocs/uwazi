import { DEFAULT_LIBRARY_URL_STATE, type LibrarySortOrder } from '../libraryUrlState.js';
import type { LibraryTableColumnDef } from './libraryTableColumns.js';

type LibrarySortOption = {
  value: string;
  label: string;
  translationContext: string;
};

type LibrarySortPropertyType = LibraryTableColumnDef['type'];

const effectiveLibrarySort = (sort: string | undefined) => sort || DEFAULT_LIBRARY_URL_STATE.sort;

const defaultLibrarySortOrder = (
  sortKey: string,
  propertyType?: LibrarySortPropertyType
): LibrarySortOrder => {
  let type: string = 'number';
  if (propertyType && propertyType !== 'builtin') {
    type = propertyType;
  } else if (sortKey === 'title') {
    type = 'text';
  }
  return type === 'text' || type === 'select' ? 'asc' : 'desc';
};

const nextLibrarySort = (
  currentSort: string,
  currentOrder: LibrarySortOrder,
  next: { sort: string; propertyType?: LibrarySortPropertyType }
): { sort: string; order: LibrarySortOrder } => {
  if (next.sort === effectiveLibrarySort(currentSort)) {
    return { sort: next.sort, order: currentOrder === 'asc' ? 'desc' : 'asc' };
  }
  return { sort: next.sort, order: defaultLibrarySortOrder(next.sort, next.propertyType) };
};

const librarySortOptions = (
  columns: Pick<LibraryTableColumnDef, 'sortKey' | 'label' | 'translationContext'>[],
  searchTerm = '',
  currentSort = ''
): LibrarySortOption[] => {
  const options: LibrarySortOption[] = [];
  const seen = new Set<string>();

  columns.forEach(column => {
    if (!column.sortKey || seen.has(column.sortKey)) {
      return;
    }
    seen.add(column.sortKey);
    options.push({
      value: column.sortKey,
      label: column.label,
      translationContext: column.translationContext ?? 'System',
    });
  });

  if (searchTerm.trim() || currentSort === '_score') {
    options.push({
      value: '_score',
      label: 'Relevance',
      translationContext: 'System',
    });
  }

  return options;
};

export type { LibrarySortOption };
export { effectiveLibrarySort, librarySortOptions, nextLibrarySort };
