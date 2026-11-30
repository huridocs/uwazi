import React, { useCallback, useEffect, useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { useAtomValue } from 'jotai';
import { Template } from '#app/apiResponseTypes.js';
import {
  getEntityViewerV2BasePath,
  isEntityViewerV2Enabled,
} from '#app/utils/entityViewerPaths.js';
import { LibraryAggregations } from '#shared/types/librarySearch.js';
import { settingsAtom, templatesAtom, thesauriAtom } from '#V2/atoms/index.js';
import { useDebouncedDraft } from '#V2/CustomHooks/useDebouncedDraft.js';
import { LibraryView } from './Components/LibraryView.js';
import { useLibraryChips } from './libraryChips.js';
import { DEFAULT_LIBRARY_URL_STATE, type LibraryFiltersState } from './libraryUrlState.js';
import {
  libraryFiltersPatch,
  pruneLibraryFilters,
  pruneUnavailableFilters,
  sameLibraryFilterCriteria,
} from './pruneLibraryFilters.js';
import { useLibraryUrlState } from './useLibraryUrlState.js';
import type { LibrarySearchHit } from '#shared/types/librarySearch.js';
import {
  forgetCreatedRows,
  mergeCreatedLibraryRows,
  rememberCreatedRow,
  type CreatedLibraryRows,
} from './Components/libraryCreatedRows.js';
import type { LoaderResponse } from './types.js';

const urlFilterPatch = (pruned: { filters: LibraryFiltersState; andFilters: string[] }) => ({
  filters: pruned.filters,
  andFilters: pruned.andFilters.length ? pruned.andFilters : null,
});

const prunedFilterPatch = (
  filters: LibraryFiltersState,
  andFilters: string[],
  templates: Template[]
) =>
  urlFilterPatch(
    pruneLibraryFilters({
      filters,
      andFilters,
      templates,
      typeIds: filters.type ?? [],
    })
  );

const appliedFilterPatch = (input: {
  filters: LibraryFiltersState;
  andFilters: string[];
  templates: Template[];
  aggregations: LibraryAggregations;
}) => {
  const scoped = prunedFilterPatch(input.filters, input.andFilters, input.templates);
  return urlFilterPatch(
    pruneUnavailableFilters({
      filters: scoped.filters,
      andFilters: scoped.andFilters ?? [],
      templates: input.templates,
      aggregations: input.aggregations,
    })
  );
};

const useAppliedLibraryFilters = (
  source: {
    urlState: { filters: LibraryFiltersState; andFilters: string[] };
    templates: Template[];
    aggregations: LibraryAggregations;
  },
  updateUrl: (patch: { filters: LibraryFiltersState; andFilters: string[] | null }) => void
) => {
  const { urlState, templates, aggregations } = source;
  const patch = templates.length
    ? appliedFilterPatch({
        filters: urlState.filters,
        andFilters: urlState.andFilters,
        templates,
        aggregations,
      })
    : undefined;

  useEffect(() => {
    if (!patch || sameLibraryFilterCriteria(urlState, patch)) {
      return;
    }
    updateUrl(patch);
  }, [patch, updateUrl, urlState]);
};

/** Owns library search state (URL + selection) and the workspace chrome.
 *  Result visualization is delegated to Viewers (cards, map, table, …). */
const useLibrarySearchInput = (
  search: string,
  updateUrl: (patch: { search: string | null; page: null }) => void
) => {
  const commitSearch = useCallback(
    (value: string) => {
      updateUrl({ search: value || null, page: null });
    },
    [updateUrl]
  );
  return useDebouncedDraft(search, commitSearch, {
    shouldCommitImmediately: value => value === '',
  });
};

const useLibrarySelection = (rows: readonly LibrarySearchHit[], totalRows: number) => {
  const revalidator = useRevalidator();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [created, setCreated] = useState<CreatedLibraryRows>({ hits: [], totalBefore: null });
  return {
    selectedIds,
    setSelectedIds,
    listed: mergeCreatedLibraryRows(rows, totalRows, created),
    onClosePreview: () => setSelectedIds([]),
    onEntitiesDeleted: (sharedIds: readonly string[]) => {
      setCreated(current => forgetCreatedRows(current, sharedIds));
    },
    onEntityCreated: (_sharedId?: string, row?: LibrarySearchHit) => {
      void revalidator.revalidate();
      if (row?.sharedId) {
        setCreated(current => rememberCreatedRow(current, { row, totalRows, rows }));
      }
    },
  };
};

const LibraryController = () => {
  const data = useLoaderData() as LoaderResponse;
  const { urlState, updateUrl } = useLibraryUrlState();
  const settings = useAtomValue(settingsAtom);
  const templates = useAtomValue(templatesAtom);
  const thesauri = useAtomValue(thesauriAtom);
  const {
    selectedIds,
    setSelectedIds,
    listed,
    onClosePreview,
    onEntitiesDeleted,
    onEntityCreated,
  } = useLibrarySelection(data.rows, data.totalRows);
  const {
    draft: searchInput,
    setDraft: setSearchInput,
    commitNow: commitSearchNow,
  } = useLibrarySearchInput(urlState.search, updateUrl);

  useAppliedLibraryFilters({ urlState, templates, aggregations: data.aggregations }, updateUrl);

  const chips = useLibraryChips({
    urlState,
    aggregations: data.aggregations,
    templates,
    thesauri,
    updateUrl,
  });

  return (
    <LibraryView
      rows={listed.rows}
      totalRows={listed.totalRows}
      aggregations={data.aggregations}
      search={searchInput}
      committedSearch={urlState.search}
      onSearchChange={setSearchInput}
      onSearchSubmit={commitSearchNow}
      view={urlState.view}
      onViewChange={view => {
        updateUrl({ view: view === DEFAULT_LIBRARY_URL_STATE.view ? null : view });
      }}
      sort={urlState.sort}
      order={urlState.order}
      onSortChange={(nextSort, nextOrder) => {
        updateUrl({
          sort: nextSort || null,
          order: nextOrder === DEFAULT_LIBRARY_URL_STATE.order ? null : nextOrder,
          page: null,
        });
      }}
      filters={urlState.filters}
      andFilters={urlState.andFilters}
      permissionFilters={urlState.permissionFilters}
      permissionsAnd={urlState.permissionsAnd}
      onPermissionFiltersChange={permissionFilters => {
        updateUrl({
          permissionFilters: permissionFilters.length ? permissionFilters : null,
          page: null,
        });
      }}
      onPermissionsAndChange={and => {
        updateUrl({ permissionsAnd: and ? true : null, page: null });
      }}
      onClearFilters={() => {
        updateUrl({
          filters: null,
          andFilters: null,
          permissionFilters: null,
          permissionsAnd: null,
          page: null,
        });
      }}
      onFiltersChange={filters => {
        updateUrl(libraryFiltersPatch(filters, urlState.andFilters, templates));
      }}
      onAndFiltersChange={andFilters => {
        updateUrl(
          templates.length
            ? libraryFiltersPatch(urlState.filters, andFilters, templates)
            : { andFilters: andFilters.length ? andFilters : null, page: null }
        );
      }}
      chips={chips}
      selectedIds={selectedIds}
      onSelectedIdsChange={setSelectedIds}
      onClosePreview={onClosePreview}
      entityBasePath={getEntityViewerV2BasePath(isEntityViewerV2Enabled(settings.features))}
      page={urlState.page}
      limit={urlState.limit}
      onPageChange={page => {
        updateUrl({ page: page <= 1 ? null : page });
      }}
      onLimitChange={limit => {
        updateUrl({
          limit: limit === DEFAULT_LIBRARY_URL_STATE.limit ? null : limit,
          page: null,
        });
      }}
      onEntityCreated={onEntityCreated}
      onEntitiesDeleted={onEntitiesDeleted}
    />
  );
};

export { LibraryController };
