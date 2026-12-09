import { DateTime } from 'luxon';
import { ClientThesaurus, Template } from '#app/apiResponseTypes.js';
import type { LibraryAggregations, LibraryFacetBucket } from '#shared/types/librarySearch.js';
import { isNumericFilterValue, toSecondsBound } from './libraryRangeFilters.js';
import { isDateFilterType } from './filterPropertyType.js';
import { MISSING_FACET_ID, NO_LABEL_KEY, SYSTEM_CONTEXT } from './missingFacetLabel.js';

type ChipParts = {
  propertyLabel: string;
  propertyContext?: string;
  valueLabel: string;
  valueContext?: string;
  translateValue: boolean;
};

type ChipProperty = {
  content?: string;
  label?: string;
  name: string;
  templateId?: string;
  type?: string;
};

const toLuxonDateFormat = (dateFormat = 'dd/MM/yyyy') =>
  dateFormat.replace(/YYYY/g, 'yyyy').replace(/DD/g, 'dd');

const formatDateChipValue = (value: string, dateFormat?: string): string | undefined => {
  const trimmed = value.trim();
  if (!isNumericFilterValue(trimmed)) {
    return undefined;
  }
  const seconds = toSecondsBound(trimmed);
  if (seconds === null) {
    return undefined;
  }
  const formatted = DateTime.fromSeconds(seconds, { zone: 'utc' });
  return formatted.isValid ? formatted.toFormat(toLuxonDateFormat(dateFormat)) : undefined;
};

const propertiesOf = (template: Template) => [
  ...(template.commonProperties ?? []),
  ...(template.properties ?? []),
];

const matchesNamed = (templates: Template[], name: string): ChipProperty[] =>
  templates.flatMap(template => {
    const property = propertiesOf(template).find(item => item.name === name);
    if (!property) {
      return [];
    }
    return [
      {
        ...(property.content ? { content: property.content } : {}),
        label: property.label,
        name: property.name,
        templateId: template._id,
        ...(property.type ? { type: property.type } : {}),
      },
    ];
  });

const namedProperty = (templates: Template[], name: string): ChipProperty | undefined => {
  const matches = matchesNamed(templates, name);
  const [first] = matches;
  if (!first || matches.length === 1) {
    return first;
  }
  const label = matches.every(item => item.label === first.label) ? first.label : first.name;
  return { ...first, templateId: undefined, label };
};

const nestedGroupKey = (name: string, propertyName: string) =>
  name.startsWith(`${propertyName}.`) ? name.slice(propertyName.length + 1) : undefined;

const flattenThesaurusValues = (
  values: ClientThesaurus['values'] | undefined
): { id: string; label: string }[] => {
  if (!values) {
    return [];
  }
  return values.flatMap(value => [
    ...(value.id ? [{ id: value.id, label: value.label }] : []),
    ...flattenThesaurusValues(value.values as ClientThesaurus['values'] | undefined),
  ]);
};

const thesaurusValueLabel = (thesauri: ClientThesaurus[], contentId: string, valueId: string) => {
  const thesaurus = thesauri.find(item => item._id === contentId);
  if (!thesaurus) {
    return undefined;
  }
  return flattenThesaurusValues(thesaurus.values).find(value => value.id === valueId)?.label;
};

const propertyContext = (property: ChipProperty | undefined) =>
  property?.templateId || property?.name;

const plainChip = (
  property: ChipProperty | undefined,
  key: string,
  valueLabel: string
): ChipParts => ({
  propertyLabel: property?.label ?? key,
  propertyContext: propertyContext(property),
  valueLabel,
  translateValue: false,
});

const aggregationValueLabel = (
  buckets: LibraryFacetBucket[] | undefined,
  value: string
): string | undefined => {
  if (!buckets) {
    return undefined;
  }
  const match = buckets.find(bucket => bucket.id === value);
  if (match?.label) {
    return match.label;
  }
  return buckets.reduce<string | undefined>((found, bucket) => {
    if (found) {
      return found;
    }
    return aggregationValueLabel(bucket.values, value);
  }, undefined);
};

type ChipSources = {
  templates: Template[];
  aggregations?: LibraryAggregations;
  thesauri?: ClientThesaurus[];
  typeIds?: string[];
  dateFormat?: string;
};

const templatesInScope = (templates: Template[], typeIds: string[] | undefined) => {
  const selected = (typeIds ?? []).filter(Boolean);
  if (!selected.length) {
    return templates;
  }
  const scoped = templates.filter(template => selected.includes(template._id));
  return scoped.length ? scoped : templates;
};

const propertyNamed = (templates: Template[], name: string) => {
  const direct = namedProperty(templates, name);
  if (direct) {
    return direct;
  }
  const separator = name.indexOf('.');
  return separator < 1 ? undefined : namedProperty(templates, name.slice(0, separator));
};

const findProperty = (templates: Template[], name: string, typeIds?: string[]) => {
  const scoped = templatesInScope(templates, typeIds);
  const match = propertyNamed(scoped, name);
  if (match || scoped === templates) {
    return match;
  }
  return propertyNamed(templates, name);
};

const statusChip = (value: string): ChipParts => ({
  propertyLabel: 'Status',
  valueLabel: value === 'restricted' ? 'Restricted' : 'Published',
  translateValue: true,
});

const missingValueChip = (propertyLabel: string, context?: string): ChipParts => ({
  propertyLabel,
  ...(context ? { propertyContext: context } : {}),
  valueLabel: NO_LABEL_KEY,
  valueContext: SYSTEM_CONTEXT,
  translateValue: true,
});

const typeChip = (value: string, templates: Template[]): ChipParts => {
  if (value === MISSING_FACET_ID) {
    return missingValueChip('Type');
  }
  const template = templates.find(item => item._id === value);
  return {
    propertyLabel: 'Type',
    valueLabel: template?.name ?? value,
    valueContext: template?._id,
    translateValue: true,
  };
};

const thesaurusFallbackChip = (
  property: ChipProperty | undefined,
  key: string,
  source: { value: string; thesauri: ClientThesaurus[] }
): ChipParts => {
  const fromThesaurus =
    property?.content && thesaurusValueLabel(source.thesauri, property.content, source.value);
  return {
    propertyLabel: property?.label ?? key,
    propertyContext: propertyContext(property),
    valueLabel: fromThesaurus || source.value,
    valueContext: property?.content,
    translateValue: Boolean(fromThesaurus),
  };
};

const datePropertyChip = ({
  property,
  key,
  value,
  dateFormat,
}: {
  property: ChipProperty | undefined;
  key: string;
  value: string;
  dateFormat?: string;
}): ChipParts | undefined => {
  if (!property?.type || !isDateFilterType(property.type)) {
    return undefined;
  }
  const dateLabel = formatDateChipValue(value, dateFormat);
  return dateLabel ? plainChip(property, key, dateLabel) : undefined;
};

const propertyChip = (key: string, value: string, sources: ChipSources): ChipParts => {
  const property = findProperty(sources.templates, key, sources.typeIds);
  const aggregationKey = property?.name ?? key;
  const fromAggregation = aggregationValueLabel(
    sources.aggregations?.properties?.[aggregationKey],
    value
  );
  if (fromAggregation) {
    return plainChip(property, key, fromAggregation);
  }
  const group = property ? nestedGroupKey(key, property.name) : undefined;
  if (group && value === 'any') {
    return plainChip(property, key, group);
  }
  return (
    datePropertyChip({ property, key, value, dateFormat: sources.dateFormat }) ??
    thesaurusFallbackChip(property, key, { value, thesauri: sources.thesauri ?? [] })
  );
};
const permissionChip = (
  key: string,
  value: string,
  aggregations?: LibraryAggregations
): ChipParts => {
  const level = key === 'permissions.write' ? 'write' : 'read';
  const bucket = aggregations?.permissions?.[level]?.find(item => item.id === value);
  return {
    propertyLabel: level === 'write' ? 'Can edit' : 'Can view',
    valueLabel: bucket?.label || value,
    translateValue: false,
  };
};

const resolveFilterChipParts = (key: string, value: string, sources: ChipSources): ChipParts => {
  if (key === 'permissions.read' || key === 'permissions.write') {
    return permissionChip(key, value, sources.aggregations);
  }
  if (key === 'status') {
    return statusChip(value);
  }
  if (key === 'type') {
    return typeChip(value, sources.templates);
  }
  if (value === MISSING_FACET_ID) {
    const property = findProperty(sources.templates, key, sources.typeIds);
    return missingValueChip(property?.label ?? key, propertyContext(property));
  }
  return propertyChip(key, value, sources);
};

const templateContextForProperty = (templates: Template[], name: string, typeIds?: string[]) =>
  findProperty(templates, name, typeIds)?.templateId;

export { resolveFilterChipParts, templateContextForProperty };
export type { ChipParts };
