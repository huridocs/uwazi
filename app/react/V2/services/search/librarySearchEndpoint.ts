import type { LibraryPublishedStatus, LibrarySearchQuery } from '#shared/types/librarySearch.js';
import {
  loneMillisecondRange,
  toRangeFilterValue,
} from '#V2/Routes/Library/libraryRangeFilters.js';
import {
  fromSearchEndpointResult,
  type SearchEndpointResult,
} from './librarySearchEndpointResult.js';

type NestedFilterValue = { values?: string[]; any?: boolean };

type SearchEndpointFilterValue =
  | string
  | { values: string[]; and?: boolean }
  | { from: number | null; to: number | null }
  | { properties: Record<string, NestedFilterValue> };

type SearchEndpointQuery = {
  searchTerm: string;
  types?: string[];
  filters: Record<string, SearchEndpointFilterValue>;
  from?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  includeUnpublished: boolean;
  unpublished: boolean;
  aggregatePublishingStatus: true;
  include: ['permissions'];
  fields?: string[];
  geolocation?: boolean;
  aggregatePermissionsByUsers?: boolean;
  customFilters?: {
    permissions: {
      values: { refId: string; level: 'read' | 'write' }[];
      and?: boolean;
    };
  };
};

const statusToEndpointFlags = (status: LibraryPublishedStatus | undefined) => {
  if (status === 'published') {
    return { includeUnpublished: false, unpublished: false };
  }
  if (status === 'restricted') {
    return { includeUnpublished: false, unpublished: true };
  }
  return { includeUnpublished: true, unpublished: false };
};

const usableFilterValues = (values: string[]): string[] =>
  values.map(value => value.trim()).filter(Boolean);

const toListFilterValue = (usable: string[], and: boolean): SearchEndpointFilterValue => {
  if (and) {
    return { values: usable, and: true };
  }
  if (usable.length === 1) {
    return usable[0];
  }
  return { values: usable };
};

const toEndpointFilterValue = (
  values: string[],
  and = false
): SearchEndpointFilterValue | undefined => {
  if (values.length === 2) {
    const range = toRangeFilterValue(values[0].trim(), values[1].trim());
    if (range) {
      return range;
    }
  }
  const usable = usableFilterValues(values);
  if (!usable.length) {
    return undefined;
  }
  if (usable.length === 1) {
    return loneMillisecondRange(usable[0]) ?? toListFilterValue(usable, and);
  }
  return toListFilterValue(usable, and);
};

const isNestedFilterValue = (
  value: SearchEndpointFilterValue
): value is { properties: Record<string, NestedFilterValue> } =>
  typeof value === 'object' && 'properties' in value;

const emptyNestedProperties = (): Record<string, NestedFilterValue> => ({});

const setNestedFilter = (
  filters: Record<string, SearchEndpointFilterValue>,
  nested: { parent: string; child: string; values: string[] }
) => {
  const current = filters[nested.parent];
  const properties = isNestedFilterValue(current)
    ? { ...current.properties }
    : emptyNestedProperties();
  if (nested.values.length === 1 && nested.values[0] === 'any') {
    properties[nested.child] = { any: true };
  } else {
    const usable = usableFilterValues(nested.values).filter(value => value !== 'any');
    if (!usable.length) {
      return;
    }
    properties[nested.child] = { values: usable };
  }
  filters[nested.parent] = { properties };
};

const projectedFields = (query: LibrarySearchQuery) => {
  if (!query.fields?.length) {
    return undefined;
  }
  if (!query.includeFiles) {
    return query.fields;
  }
  return [...new Set([...query.fields, 'documents', 'attachments'])];
};

const toSearchEndpointQuery = (query: LibrarySearchQuery): SearchEndpointQuery => {
  const { includeUnpublished, unpublished } = statusToEndpointFlags(query.publishedStatus);
  const andKeys = new Set(query.andFilters ?? []);
  const filters: Record<string, SearchEndpointFilterValue> = {};
  Object.entries(query.filters ?? {}).forEach(([key, values]) => {
    if (!values.length) {
      return;
    }
    const separator = key.indexOf('.');
    if (separator > 0) {
      setNestedFilter(filters, {
        parent: key.slice(0, separator),
        child: key.slice(separator + 1),
        values,
      });
      return;
    }
    const next = toEndpointFilterValue(values, andKeys.has(key));
    if (next !== undefined) {
      filters[key] = next;
    }
  });
  const fields = projectedFields(query);
  const permissionFilters = query.permissionFilters ?? [];

  return {
    searchTerm: query.searchTerm || '',
    ...(query.templateIds?.length ? { types: query.templateIds } : {}),
    filters,
    from: query.from,
    limit: query.limit,
    ...(query.sort ? { sort: query.sort } : {}),
    ...(query.order ? { order: query.order } : {}),
    includeUnpublished,
    unpublished,
    aggregatePublishingStatus: true,
    include: ['permissions'],
    ...(fields?.length ? { fields } : {}),
    ...(query.geolocation ? { geolocation: true } : {}),
    ...(query.aggregatePermissionsByUsers ? { aggregatePermissionsByUsers: true } : {}),
    ...(permissionFilters.length
      ? {
          customFilters: {
            permissions: {
              values: permissionFilters.map(({ refId, level }) => ({ refId, level })),
              ...(query.permissionsAnd ? { and: true } : {}),
            },
          },
        }
      : {}),
  };
};

export { fromSearchEndpointResult, toSearchEndpointQuery };
export type { SearchEndpointQuery, SearchEndpointResult };
