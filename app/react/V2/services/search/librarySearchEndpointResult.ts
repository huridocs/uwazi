import type {
  LibraryAggregations,
  LibraryFacetBucket,
  LibraryPermissionBucket,
  LibrarySearchResult,
} from '#shared/types/librarySearch.js';
import type { EntitySchema } from '#shared/types/entityType.js';
import { libraryFacetIcon } from './libraryFacetIcon.js';

type RawBucket = {
  key: string | number;
  label?: string;
  filtered?: {
    doc_count?: number;
    total?: { filtered?: { doc_count?: number } };
  };
  values?: RawBucket[];
  icon?: EntitySchema['icon'] | string;
};

type RawAggregation = {
  type?: string;
  buckets?: RawBucket[];
  [key: string]: unknown;
};

type SearchEndpointResult = {
  rows?: LibrarySearchResult['rows'];
  totalRows?: number;
  aggregations?: {
    all?: Record<string, RawAggregation>;
  };
};

const HIDDEN_AGGREGATION_KEYS = new Set([
  '_types',
  '_published',
  'generatedToc',
  '_permissions.self',
  '_permissions.read',
  '_permissions.write',
]);

const bucketDocCount = (bucket: RawBucket) =>
  bucket.filtered?.doc_count ?? bucket.filtered?.total?.filtered?.doc_count ?? 0;

const toPermissionBuckets = (buckets: RawBucket[] | undefined): LibraryPermissionBucket[] =>
  (buckets ?? [])
    .filter(bucket => bucket.key !== 'missing' && bucket.key !== 'any')
    .map(bucket => ({
      id: String(bucket.key),
      ...(bucket.label ? { label: bucket.label } : {}),
      count: bucketDocCount(bucket),
      group:
        bucket.icon === 'users' ||
        (typeof bucket.icon === 'object' && bucket.icon?._id === 'users'),
    }));

const bucketCount = (buckets: RawBucket[] | undefined, key: string) =>
  buckets?.find(bucket => String(bucket.key) === key)?.filtered?.doc_count ?? 0;

const toFacetBuckets = (buckets: RawBucket[] | undefined): LibraryFacetBucket[] =>
  (buckets ?? [])
    .filter(bucket => bucketDocCount(bucket) > 0)
    .map(bucket => {
      const values = bucket.values ? toFacetBuckets(bucket.values) : undefined;
      const icon = libraryFacetIcon(typeof bucket.icon === 'string' ? undefined : bucket.icon);
      return {
        id: String(bucket.key),
        label: bucket.label,
        count: bucketDocCount(bucket),
        ...(icon ? { icon } : {}),
        ...(values?.length ? { values } : {}),
      };
    });

const nestedGroupsFromParent = (aggregation: RawAggregation): LibraryFacetBucket[] => {
  const groups: LibraryFacetBucket[] = [];
  Object.entries(aggregation).forEach(([subKey, value]) => {
    if (subKey === 'type' || subKey === 'doc_count' || subKey === 'meta' || subKey === 'buckets') {
      return;
    }
    const nested = value as RawAggregation | undefined;
    if (!nested?.buckets?.length) {
      return;
    }
    const values = toFacetBuckets(nested.buckets);
    if (!values.length) {
      return;
    }
    groups.push({
      id: subKey,
      label: subKey,
      count: values.reduce((sum, bucket) => sum + bucket.count, 0),
      values,
    });
  });
  return groups;
};

const fromSearchEndpointResult = (response: SearchEndpointResult): LibrarySearchResult => {
  const all = (response.aggregations?.all ?? {}) as Record<string, RawAggregation>;
  const properties: LibraryAggregations['properties'] = {};
  Object.entries(all).forEach(([key, aggregation]) => {
    if (HIDDEN_AGGREGATION_KEYS.has(key) || aggregation.type === 'nested') {
      return;
    }
    if (aggregation.buckets?.length) {
      const buckets = toFacetBuckets(aggregation.buckets);
      if (buckets.length) {
        properties[key] = buckets;
      }
      return;
    }
    const nested = nestedGroupsFromParent(aggregation);
    if (nested.length) {
      properties[key] = nested;
    }
  });

  return {
    rows: response.rows ?? [],
    totalRows: response.totalRows ?? 0,
    aggregations: {
      templates: toFacetBuckets(all._types?.buckets),
      published: {
        published: bucketCount(all._published?.buckets, 'true'),
        restricted: bucketCount(all._published?.buckets, 'false'),
      },
      properties,
      permissions: {
        read: toPermissionBuckets(all['_permissions.read']?.buckets),
        write: toPermissionBuckets(all['_permissions.write']?.buckets),
      },
    },
  };
};

export { fromSearchEndpointResult };
export type { SearchEndpointResult };
