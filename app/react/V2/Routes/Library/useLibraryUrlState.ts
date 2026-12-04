import { useCallback, useState } from 'react';
import { useStore } from 'jotai';
import { useQueryStates } from 'nuqs';
import { settingsAtom } from '#V2/atoms/index.js';
import {
  storedLibraryFiltersFromPatch,
  writeStoredLibraryFilters,
  type StoredLibraryFilters,
} from './libraryFiltersStorage.js';
import { librarySearchParams } from './librarySearchParams.js';
import { libraryViewFallback } from './libraryUrlState.js';

type LibraryUrlSetter = ReturnType<
  typeof useQueryStates<ReturnType<typeof librarySearchParams>>
>[1];
type LibraryUrlPatch = Parameters<LibraryUrlSetter>[0];

const persistLibraryUrlFilters = (patch: LibraryUrlPatch, current: StoredLibraryFilters) => {
  if (
    !patch ||
    typeof patch !== 'object' ||
    !(
      'filters' in patch ||
      'andFilters' in patch ||
      'permissionFilters' in patch ||
      'permissionsAnd' in patch
    )
  ) {
    return;
  }
  writeStoredLibraryFilters(storedLibraryFiltersFromPatch(patch, current));
};

const useLibraryUrlState = () => {
  const store = useStore();
  const [{ parsers, viewFallback }] = useState(() => {
    const fallback = libraryViewFallback(store.get(settingsAtom).defaultLibraryView);
    return { parsers: librarySearchParams(fallback), viewFallback: fallback };
  });
  const [urlState, setUrlState] = useQueryStates(parsers);

  const updateUrl = useCallback(
    (patch: LibraryUrlPatch) => {
      persistLibraryUrlFilters(patch, {
        filters: urlState.filters,
        andFilters: urlState.andFilters,
        permissionFilters: urlState.permissionFilters,
        permissionsAnd: urlState.permissionsAnd,
      });
      setUrlState(patch).catch(() => undefined);
    },
    [
      setUrlState,
      urlState.andFilters,
      urlState.filters,
      urlState.permissionFilters,
      urlState.permissionsAnd,
    ]
  );

  return { urlState, updateUrl, viewFallback };
};

export { useLibraryUrlState };
