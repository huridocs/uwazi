import type { MetadataObjectSchema } from '#shared/types/commonTypes.js';

type StoredPropertyAttributes = {
  values: unknown[];
  attributes: (string[] | undefined)[];
};

type MetadataAttributesSidecar = Record<string, StoredPropertyAttributes>;

const stringAttributes = (entry: unknown): string[] | undefined => {
  if (typeof entry !== 'object' || entry === null || !('attributes' in entry)) {
    return undefined;
  }
  const { attributes } = entry as { attributes?: unknown };
  if (!Array.isArray(attributes) || attributes.some(item => typeof item !== 'string')) {
    return undefined;
  }
  return attributes;
};

const entryValue = (entry: unknown): unknown => {
  if (typeof entry === 'object' && entry !== null && 'value' in entry) {
    return (entry as { value: unknown }).value;
  }
  return entry;
};

const collectMetadataAttributes = (
  metadata: Record<string, unknown> | null | undefined
): MetadataAttributesSidecar | undefined => {
  if (!metadata) {
    return undefined;
  }
  const sidecar: MetadataAttributesSidecar = {};
  Object.entries(metadata).forEach(([name, raw]) => {
    if (!Array.isArray(raw) || raw.length === 0) {
      return;
    }
    const attributes = raw.map(stringAttributes);
    if (attributes.every(item => item === undefined)) {
      return;
    }
    sidecar[name] = { values: raw.map(entryValue), attributes };
  });
  return Object.keys(sidecar).length > 0 ? sidecar : undefined;
};

const withAttributes = (
  entry: MetadataObjectSchema,
  attributes: string[] | undefined
): MetadataObjectSchema => {
  if (attributes === undefined || entry.attributes !== undefined) {
    return entry;
  }
  return { ...entry, attributes };
};

const valueKey = (value: unknown): string => {
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '';
  }
};

const attributesByUniqueValue = (stored: StoredPropertyAttributes) => {
  const counts = new Map<string, number>();
  stored.values.forEach(value => {
    const key = valueKey(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const byValue = new Map<string, string[] | undefined>();
  stored.values.forEach((value, index) => {
    const key = valueKey(value);
    if (counts.get(key) === 1) {
      byValue.set(key, stored.attributes[index]);
    }
  });
  return byValue;
};

const applyStoredAttributes = (
  wrapped: MetadataObjectSchema[],
  stored: StoredPropertyAttributes | undefined
): MetadataObjectSchema[] => {
  if (!stored) {
    return wrapped;
  }
  if (wrapped.length === 1 && stored.attributes.length === 1) {
    return [withAttributes(wrapped[0], stored.attributes[0])];
  }
  const byValue = attributesByUniqueValue(stored);
  return wrapped.map(entry => withAttributes(entry, byValue.get(valueKey(entry.value))));
};

const omitMetadataAttributes = <T extends object>(entity: T): Omit<T, 'metadataAttributes'> => {
  if (!('metadataAttributes' in entity)) {
    return entity;
  }
  const { metadataAttributes: _removed, ...rest } = entity as T & {
    metadataAttributes?: unknown;
  };
  return rest;
};

export { applyStoredAttributes, collectMetadataAttributes, omitMetadataAttributes };
export type { MetadataAttributesSidecar, StoredPropertyAttributes };
