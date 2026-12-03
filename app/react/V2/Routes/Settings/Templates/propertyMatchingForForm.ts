import { PropertyMatching, type PropertyMatch, type TemplateDuplicate } from '#templates';
import type { ClientProperty, ClientTemplateSchema } from '#V2/shared/types.js';

type PropertyMatchingForForm = {
  name: string;
  duplicate: TemplateDuplicate | undefined;
  matches: PropertyMatch[];
};

type PropertyMatchingForFormInput = {
  candidate: ClientProperty;
  template: ClientTemplateSchema;
  templates: ClientTemplateSchema[];
  editingPropertyId?: string;
};

const rowIdOf = (property: object) => {
  if (!('rowId' in property) || typeof property.rowId !== 'string') return undefined;
  return property.rowId;
};

const identify = <T extends { _id?: ClientProperty['_id'] }>(property: T, fallback?: string) => ({
  ...property,
  _id: property._id ?? rowIdOf(property) ?? fallback,
});

const propertyMatchingForForm = ({
  candidate,
  template,
  templates,
  editingPropertyId,
}: PropertyMatchingForFormInput): PropertyMatchingForForm => {
  const property = { ...candidate, _id: editingPropertyId ?? candidate._id };
  const duplicate = PropertyMatching.findDuplicateInTemplate(property, {
    properties: template.properties?.map(item => identify(item)),
    commonProperties: template.commonProperties?.map(item =>
      identify(item, item.name || undefined)
    ),
  });
  const { name, matches } = PropertyMatching.findMatches(property, templates, {
    templateId: template._id,
  });

  return { name, duplicate, matches };
};

export { propertyMatchingForForm };
export type { PropertyMatchingForForm };
