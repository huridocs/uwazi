import type { LibraryFiltersState } from './libraryUrlState.js';
import { hasOpenEndedNumericRangeSlots } from './libraryRangeFilters.js';

const nonEmptyFilterValues = (values: string[]): string[] =>
  values.map(value => value.trim()).filter(Boolean);

const normalizeStatus = (values: string[]): string[] | undefined => {
  const unique = [...new Set(values)].filter(
    value => value === 'published' || value === 'restricted'
  );
  if (!unique.length || (unique.includes('published') && unique.includes('restricted'))) {
    return undefined;
  }
  return unique;
};

const normalizeFilterEntry = (
  key: string,
  values: string[]
): { key: string; values: string[] } | undefined => {
  if (key !== 'status' && hasOpenEndedNumericRangeSlots(values)) {
    return { key, values: values.map(value => value.trim()) };
  }
  const usable = nonEmptyFilterValues(values);
  if (!usable.length) {
    return undefined;
  }
  if (key === 'status') {
    const status = normalizeStatus(usable);
    return status ? { key: 'status', values: status } : undefined;
  }
  return { key, values: usable };
};

const normalizeFilters = (filters: LibraryFiltersState): LibraryFiltersState => {
  const next: LibraryFiltersState = {};
  Object.entries(filters).forEach(([key, values]) => {
    const entry = normalizeFilterEntry(key, values);
    if (entry) {
      next[entry.key] = entry.values;
    }
  });
  return next;
};

export { normalizeFilters };
