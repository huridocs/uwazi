import { useEffect, useRef } from 'react';
import type { LibraryFacetBucket } from '#shared/types/librarySearch.js';

const useRememberedBuckets = (
  buckets: LibraryFacetBucket[],
  lookupBuckets: LibraryFacetBucket[] | null,
  selected: string[]
) => {
  const remembered = useRef<LibraryFacetBucket[]>([]);
  useEffect(() => {
    const byId = new Map(remembered.current.map(bucket => [bucket.id, bucket]));
    [...buckets, ...(lookupBuckets ?? [])].forEach(bucket => byId.set(bucket.id, bucket));
    remembered.current = selected.flatMap(id => byId.get(id) ?? []);
  }, [buckets, lookupBuckets, selected]);
  return remembered.current;
};

const withSelectedBuckets = (
  source: LibraryFacetBucket[],
  remembered: LibraryFacetBucket[],
  selected: string[]
) => {
  const present = new Set(source.map(bucket => bucket.id));
  const missing = remembered.filter(
    bucket => selected.includes(bucket.id) && !present.has(bucket.id)
  );
  return missing.length ? [...source, ...missing] : source;
};

export { useRememberedBuckets, withSelectedBuckets };
