import React, { useEffect, useState, type ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { t, Translate } from '#app/I18N/index.js';
import translate, { getContext, getLocaleTranslation } from '#shared/translate.js';
import { localeAtom, translationsAtom } from '#V2/atoms/index.js';
import type { LibraryFacetBucket } from '#shared/types/librarySearch.js';
import { MISSING_FACET_ID, NO_LABEL_KEY, SYSTEM_CONTEXT } from '../missingFacetLabel.js';
import type { FacetLookup } from '../lookupAggregation.js';
import { AndOrToggle } from './AndOrToggle.js';
import { FacetCard, FacetTree, type FacetMode } from './FacetCard.js';
import { capFacetBuckets, sortFacetBuckets } from './facetBucketOrder.js';
import { useRememberedBuckets, withSelectedBuckets } from './rememberedFacetBuckets.js';

const OPTIONS_CAP = 10;

type KeywordFacetProps = {
  title: ReactNode;
  buckets: LibraryFacetBucket[];
  selected: string[];
  onToggle: (id: string) => void;
  onClear?: () => void;
  open?: boolean;
  mode?: FacetMode;
  onModeChange?: (mode: FacetMode) => void;
  lookup?: FacetLookup;
  valueContext?: string;
  defaultExpanded?: boolean;
  alwaysSearch?: boolean;
  optionsCap?: number;
  sort?: boolean;
};

type BucketLabel = (bucket: LibraryFacetBucket) => string;

type FacetSearch = {
  missingLabel: string;
  labelOf: BucketLabel;
};

const bucketSearchText = (bucket: LibraryFacetBucket, search: FacetSearch) => {
  const systemLabel = bucket.id === MISSING_FACET_ID ? search.missingLabel : '';
  return `${systemLabel} ${search.labelOf(bucket)} ${bucket.label || ''} ${bucket.id}`.toLowerCase();
};

const matchesQuery = (bucket: LibraryFacetBucket, query: string, search: FacetSearch): boolean =>
  !query ||
  bucketSearchText(bucket, search).includes(query) ||
  Boolean(bucket.values?.some(child => matchesQuery(child, query, search)));

const useFacetLookup = (lookup: FacetLookup | undefined, search: string) => {
  const [lookupBuckets, setLookupBuckets] = useState<LibraryFacetBucket[] | null>(null);
  const [lookupTotal, setLookupTotal] = useState<number>();
  const [lookupError, setLookupError] = useState(false);

  useEffect(() => {
    if (!lookup) {
      return undefined;
    }
    let cancelled = false;
    const delay = search.trim() ? 200 : 0;
    const timer = window.setTimeout(() => {
      lookup(search.trim())
        .then(result => {
          if (cancelled) {
            return;
          }
          setLookupBuckets(result.buckets);
          setLookupTotal(result.total);
          setLookupError(false);
        })
        .catch(() => {
          if (!cancelled) {
            setLookupError(true);
          }
        });
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lookup, search]);

  return { lookupBuckets, lookupTotal, lookupError };
};

const listExpanded = (showAll: boolean, count: number, cap: number) => showAll && count > cap;

const searchedBuckets = (source: LibraryFacetBucket[], query: string, search: FacetSearch) => {
  const filtered = query ? source.filter(bucket => matchesQuery(bucket, query, search)) : source;
  const groups = filtered.filter(bucket => bucket.id !== 'any');
  return { groups, anyBucket: filtered.find(bucket => bucket.id === 'any') };
};

const keywordFacetView = (input: {
  buckets: LibraryFacetBucket[];
  lookup?: FacetLookup;
  lookupBuckets: LibraryFacetBucket[] | null;
  lookupTotal?: number;
  search: string;
  showAll: boolean;
  optionsCap: number;
  alwaysSearch: boolean;
  missingLabel: string;
  selected: string[];
  sort: boolean;
  labelOf: BucketLabel;
  remembered: LibraryFacetBucket[];
}) => {
  const source = withSelectedBuckets(
    input.lookup ? (input.lookupBuckets ?? input.buckets) : input.buckets,
    input.lookup && !input.search.trim() ? input.remembered : [],
    input.selected
  );
  const query = input.lookup ? '' : input.search.trim().toLowerCase();
  const { groups, anyBucket } = searchedBuckets(source, query, {
    missingLabel: input.missingLabel,
    labelOf: input.labelOf,
  });
  const pinnedAny = anyBucket && input.selected.includes(anyBucket.id) ? anyBucket : undefined;
  const expanded = listExpanded(input.showAll, groups.length, input.optionsCap);
  const ordered = sortFacetBuckets({
    buckets: pinnedAny ? [...groups, pinnedAny] : groups,
    selected: input.selected,
    showAll: expanded,
    sort: input.sort,
    labelOf: input.labelOf,
  });
  const capped = capFacetBuckets(ordered, pinnedAny ? undefined : anyBucket, {
    showAll: expanded,
    optionsCap: input.optionsCap,
    selected: input.selected,
  });
  const totalKnown = input.lookupTotal ?? source.filter(bucket => bucket.id !== 'any').length;
  const showSearch =
    input.alwaysSearch ||
    Boolean(input.lookup) ||
    Boolean(input.search.trim()) ||
    totalKnown > input.optionsCap;
  return { ...capped, showSearch, query, expanded };
};

const useFacetLabel = (valueContext?: string) => {
  const translations = useAtomValue(translationsAtom);
  const locale = useAtomValue(localeAtom);
  const localeTranslation = getLocaleTranslation(translations, locale);
  const missingLabel = translate(
    getContext(localeTranslation, SYSTEM_CONTEXT),
    NO_LABEL_KEY,
    NO_LABEL_KEY
  );
  const labelOf = (bucket: LibraryFacetBucket) => {
    if (bucket.id === MISSING_FACET_ID) {
      return missingLabel;
    }
    const source = bucket.label ?? '';
    if (!valueContext) {
      return source;
    }
    return translate(getContext(localeTranslation, valueContext), source, source);
  };
  return { missingLabel, labelOf };
};

const KeywordFacet = ({
  title,
  buckets,
  selected,
  onToggle,
  onClear,
  open = true,
  mode = 'or',
  onModeChange,
  lookup,
  valueContext,
  defaultExpanded = false,
  alwaysSearch = false,
  optionsCap = OPTIONS_CAP,
  sort = false,
}: KeywordFacetProps) => {
  const { missingLabel, labelOf } = useFacetLabel(valueContext);
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const lookupState = useFacetLookup(lookup, search);
  const remembered = useRememberedBuckets(buckets, lookupState.lookupBuckets, selected);
  const view = keywordFacetView({
    buckets,
    lookup,
    search,
    showAll,
    optionsCap,
    alwaysSearch,
    missingLabel,
    selected,
    sort,
    labelOf,
    remembered,
    ...lookupState,
  });
  const { lookupError } = lookupState;
  const { visible, hidden, showSearch, query, expanded } = view;

  const headerAction = onModeChange ? (
    <AndOrToggle value={mode} onChange={onModeChange} />
  ) : undefined;

  return (
    <FacetCard title={title} open={open} headerAction={headerAction} stacked={showSearch}>
      {showSearch && (
        <div className="px-1">
          <div className="relative flex h-8 items-center gap-1.5 rounded-md border border-border bg-warm px-2 transition-all focus-within:border-carbon/40 focus-within:ring-2 focus-within:ring-carbon/20">
            <input
              type="search"
              value={search}
              onChange={event => {
                setSearch(event.target.value);
                setShowAll(false);
              }}
              placeholder={t('System', 'Search', null, false)}
              aria-label={t('System', 'Search', null, false)}
              className="min-w-0 flex-1 bg-transparent text-xs font-medium text-ink placeholder:text-ink-muted focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                aria-label={t('System', 'Clear search', null, false)}
                onClick={() => setSearch('')}
                className="shrink-0 cursor-pointer text-ink-muted hover:text-ink"
              >
                <XMarkIcon className="h-3.5 w-3.5" />
              </button>
            ) : (
              <MagnifyingGlassIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            )}
          </div>
        </div>
      )}
      <div>
        {lookupError && (
          <p className="px-2 py-1 text-xs text-seal">
            <Translate>Could not load suggestions.</Translate>
          </p>
        )}
        {open && visible.length === 0 ? (
          <p className="px-2 py-1 text-xs text-ink-muted">
            <Translate>No matches.</Translate>
          </p>
        ) : (
          <FacetTree
            buckets={visible}
            catalog={buckets}
            selected={selected}
            onToggle={onToggle}
            valueContext={valueContext}
            defaultExpanded={defaultExpanded}
            forceExpanded={Boolean(query)}
          />
        )}
        {hidden > 0 && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="cursor-pointer px-2 py-1 text-xs font-medium text-ink-secondary underline underline-offset-2 hover:text-ink"
          >
            <Translate>Load more</Translate>
            {` (${hidden})`}
          </button>
        )}
        {expanded && (
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className="cursor-pointer px-2 py-1 text-xs font-medium text-ink-tertiary underline underline-offset-2 hover:text-ink"
          >
            <Translate>Show less</Translate>
          </button>
        )}
      </div>
      {onClear && selected.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="cursor-pointer px-2 py-1 text-xs font-medium text-ink-tertiary hover:text-ink"
        >
          <Translate>Clear</Translate>
        </button>
      )}
    </FacetCard>
  );
};

export { OPTIONS_CAP, KeywordFacet };
export type { KeywordFacetProps };
