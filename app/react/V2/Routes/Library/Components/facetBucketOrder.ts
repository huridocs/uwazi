import type { LibraryFacetBucket } from '#shared/types/librarySearch.js';

type BucketLabel = (bucket: LibraryFacetBucket) => string;

const sourceLabel = (bucket: LibraryFacetBucket) => bucket.label ?? '';

const byCountThenLabel =
  (labelOf: BucketLabel) => (a: LibraryFacetBucket, b: LibraryFacetBucket) => {
    const byCount = b.count - a.count;
    if (byCount !== 0) {
      return byCount;
    }
    const left = labelOf(a);
    const right = labelOf(b);
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  };

const sinkMissing = (buckets: LibraryFacetBucket[], selected: string[]) => {
  const missing = buckets.find(bucket => bucket.id === 'missing');
  if (!missing || selected.includes(missing.id)) {
    return buckets;
  }
  return [...buckets.filter(bucket => bucket.id !== missing.id), missing];
};

const isFacetGroupChosen = (bucket: LibraryFacetBucket, selected: string[]) =>
  selected.includes(bucket.id) ||
  Boolean(bucket.values?.some(child => selected.includes(child.id)));

const withSortedValues = (
  bucket: LibraryFacetBucket,
  selected: string[],
  compare: (a: LibraryFacetBucket, b: LibraryFacetBucket) => number
): LibraryFacetBucket =>
  bucket.values
    ? { ...bucket, values: sinkMissing([...bucket.values].sort(compare), selected) }
    : bucket;

const hoistSelected = (buckets: LibraryFacetBucket[], selected: string[]) => [
  ...buckets.filter(bucket => isFacetGroupChosen(bucket, selected)),
  ...buckets.filter(bucket => !isFacetGroupChosen(bucket, selected)),
];

const RELATIONSHIP_PIN_AT = 5;

type FacetBucketOrder = {
  buckets: LibraryFacetBucket[];
  selected: string[];
  showAll: boolean;
  sort: boolean;
  labelOf?: BucketLabel;
};

const sortFacetBuckets = ({
  buckets,
  selected,
  showAll,
  sort,
  labelOf = sourceLabel,
}: FacetBucketOrder) => {
  const compare = byCountThenLabel(labelOf);
  const counted = sinkMissing([...buckets].sort(compare), selected);
  const pin = !showAll && (!sort || buckets.length >= RELATIONSHIP_PIN_AT);
  const ordered = pin ? hoistSelected(counted, selected) : counted;
  return ordered.map(bucket => withSortedValues(bucket, selected, compare));
};

export { isFacetGroupChosen, sortFacetBuckets };
