import React, { type ReactNode } from 'react';
import type { FacetLookup } from '../lookupAggregation.js';
import type { FacetMode } from './FacetCard.js';
import { KeywordFacet } from './KeywordFacet.js';
import type { LibraryFacetBucket } from '#shared/types/librarySearch.js';

type RelationshipFacetProps = {
  title: ReactNode;
  buckets: LibraryFacetBucket[];
  selected: string[];
  onToggle: (id: string) => void;
  lookup: FacetLookup;
  open?: boolean;
  mode?: FacetMode;
  onModeChange?: (mode: FacetMode) => void;
  onClear?: () => void;
  sort?: boolean;
};

const RelationshipFacet = ({
  title,
  buckets,
  selected,
  onToggle,
  lookup,
  open,
  mode,
  onModeChange,
  onClear,
  sort = false,
}: RelationshipFacetProps) => (
  <KeywordFacet
    title={title}
    buckets={buckets}
    selected={selected}
    onToggle={onToggle}
    lookup={lookup}
    open={open}
    mode={mode}
    onModeChange={onModeChange}
    onClear={onClear}
    alwaysSearch
    sort={sort}
  />
);

export type { RelationshipFacetProps };
export { RelationshipFacet };
