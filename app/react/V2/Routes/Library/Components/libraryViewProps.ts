import type {
  LibraryAggregations,
  LibraryPermissionPick,
  LibrarySearchHit,
} from '#shared/types/librarySearch.js';
import type { LibraryFiltersState, LibrarySortOrder, LibraryViewMode } from '../libraryUrlState.js';
import type { Chip } from './ActiveFiltersSheet.js';

type LibraryViewProps = {
  rows: LibrarySearchHit[];
  totalRows: number;
  aggregations: LibraryAggregations;
  search: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit?: (value: string) => void;
  committedSearch?: string;
  view: LibraryViewMode;
  onViewChange: (view: LibraryViewMode) => void;
  sort: string;
  order: LibrarySortOrder;
  onSortChange: (sort: string, order: LibrarySortOrder) => void;
  filters: LibraryFiltersState;
  onFiltersChange: (filters: LibraryFiltersState) => void;
  andFilters: string[];
  onAndFiltersChange: (andFilters: string[]) => void;
  permissionFilters?: LibraryPermissionPick[];
  permissionsAnd?: boolean;
  onPermissionFiltersChange?: (picks: LibraryPermissionPick[]) => void;
  onPermissionsAndChange?: (and: boolean) => void;
  onClearFilters?: () => void;
  chips: Chip[];
  selectedIds?: readonly string[];
  onSelectedIdsChange: (ids: string[]) => void;
  onClosePreview: () => void;
  entityBasePath: string;
  page?: number;
  limit?: number;
  onPageChange?: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  onEntityCreated?: (sharedId?: string, row?: LibrarySearchHit) => void;
  onEntitiesDeleted?: (sharedIds: readonly string[]) => void;
};

const resultsRegionClass = (view: LibraryViewMode) => {
  if (view === 'map') return 'relative min-h-0 flex-1 overflow-hidden bg-warm';
  const scroll = view === 'table' ? 'overflow-hidden' : 'overflow-auto';
  return `min-h-0 flex-1 ${scroll} bg-warm p-3`;
};

const libraryPaneMode = (creating: boolean, selectedCount: number) => {
  if (creating) return 'create';
  if (selectedCount > 0) return 'entity';
  return 'filters';
};

export { libraryPaneMode, resultsRegionClass };
export type { LibraryViewProps };
