import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import {
  readStoredLibraryFilters,
  subscribeToLibraryFilters,
  type StoredLibraryFilters,
} from './libraryFiltersStorage.js';
import { DEFAULT_LIBRARY_URL_STATE, serializeLibrarySearchString } from './libraryUrlState.js';

const hasRememberedLibraryFilters = (stored: StoredLibraryFilters) =>
  Object.keys(stored.filters).length > 0 ||
  stored.andFilters.length > 0 ||
  stored.permissionFilters.length > 0 ||
  stored.permissionsAnd;

const useRememberedLibraryUrl = (path: string, enabled: boolean): string => {
  const { key, pathname, search } = useLocation();
  const [storedFilters, setStoredFilters] = useState<StoredLibraryFilters>();

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const refreshFilters = () => setStoredFilters(readStoredLibraryFilters());
    refreshFilters();
    return subscribeToLibraryFilters(refreshFilters);
  }, [enabled, key, pathname, search]);

  const query =
    enabled && storedFilters && hasRememberedLibraryFilters(storedFilters)
      ? serializeLibrarySearchString({
          ...storedFilters,
          sort: DEFAULT_LIBRARY_URL_STATE.sort,
          order: DEFAULT_LIBRARY_URL_STATE.order,
        })
      : '';
  return query ? `${path}?${query}` : path;
};

export { useRememberedLibraryUrl };
