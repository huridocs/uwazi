import {
  FilterableProperty,
  FilterablePropertyProps,
} from '#api/core/domain/template/FilterableProperty.js';
import {
  PropertyInheritedTypeMismatchError,
  InvalidPropertyComparisonTypeError,
  PropertyRelatedTemplateMismatchError,
  PropertyRelationTypeMismatchError,
} from '#api/core/domain/template/errors.js';
import { z } from 'zod';
import { ArrayUtils } from '#api/common.v2/utils/Array.js';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { CreatePropertyAssignmentInput, Property, PropertyUpdateInfo } from './Property.js';
import { PropertyType, PropertyTypeEnum } from './PropertyType.js';
import { attributesSchema, entryCarriesAttributes } from './attributesSchema.js';
import { RelationshipEntry, RelationshipPropertyAssignment } from './PropertyValue.js';
import type { PropertyConflict } from './PropertyConflict.js';

type Inherit = {
  property: string;
  type: PropertyType;
};

type Props = {
  relationType: string;
  content?: string;
  inherit?: Inherit;
  type?: PropertyTypeEnum.Relationship;
} & Omit<FilterablePropertyProps, 'type'>;

const RelationshipValueSchema = z
  .object({
    value: z.string(),
    attributes: attributesSchema,
  })
  .passthrough();

const createSchema = (isRequired: boolean) =>
  z.object({
    value: z
      .array(RelationshipValueSchema)
      .min(isRequired ? 1 : 0, 'Relationship Property is required'),
    language: z
      .string({ required_error: 'Language is required.' })
      .min(1, 'Language must be provided.'),
  });

class V1RelationshipProperty extends FilterableProperty {
  readonly relationType: string;

  readonly content?: string;

  readonly inheritedPropertyId?: string;

  inherit?: Inherit;

  constructor(
    id: string,
    name: string,
    label: string,
    relationType: string,
    template: string,
    content?: string,
    inheritedPropertyId?: string,
    inherit?: Inherit,
    noLabel?: boolean,
    required?: boolean,
    showInCard?: boolean,
    filter?: boolean,
    defaultfilter?: boolean,
    prioritySorting?: boolean
  ) {
    super({
      id,
      type: 'relationship',
      name,
      label,
      template,
      noLabel,
      required,
      showInCard,
      filter,
      defaultfilter,
      prioritySorting,
    });
    this.content = content || '';
    this.relationType = relationType;
    this.inheritedPropertyId = inheritedPropertyId;
    this.inherit = inherit;

    if (!inheritedPropertyId) {
      delete this.inherit;
    }
  }

  get isTranslatable(): boolean {
    return false;
  }

  override updatedAttributes(other: Property): PropertyUpdateInfo {
    if (!(other instanceof V1RelationshipProperty)) {
      throw new InvalidPropertyComparisonTypeError('V1RelationshipProperty');
    }

    const updateInfo = super.updatedAttributes(other);

    if (this.relationType !== other.relationType) {
      updateInfo.updatedAttributes.push('relationType');
    }
    if (this.content !== other.content) {
      updateInfo.updatedAttributes.push('content');
    }
    if (this.inheritedPropertyId !== other.inheritedPropertyId) {
      updateInfo.updatedAttributes.push('inheritedPropertyId');
    }

    return updateInfo;
  }

  protected sameNameConflictsWith(property: Property): PropertyConflict[] {
    const conflicts = super.sameNameConflictsWith(property);
    if (!(property instanceof V1RelationshipProperty)) return conflicts;

    if (this.relationType !== property.relationType) conflicts.push('relationType');
    if (this.content !== property.content) conflicts.push('content');
    if (this.inherit?.type !== property.inherit?.type) conflicts.push('inheritType');

    return conflicts;
  }

  ensurePropertyIsConsistent(
    property: V1RelationshipProperty,
    existingTemplateName?: string
  ): void {
    super.ensurePropertyIsConsistent(property, existingTemplateName);

    const conflicts = this.conflictsWith(property);

    if (conflicts.includes('inheritType')) {
      throw new PropertyInheritedTypeMismatchError(this, property);
    }
    if (conflicts.includes('relationType')) {
      throw new PropertyRelationTypeMismatchError(this, property, existingTemplateName);
    }
    if (conflicts.includes('content')) {
      throw new PropertyRelatedTemplateMismatchError(this, property, existingTemplateName);
    }
  }

  createDefaultValue(): RelationshipPropertyAssignment {
    return {
      name: this.name,
      type: this.type,
      language: 'n/a' as LanguageISO6391,
      value: [],
      isTranslatable: this.isTranslatable,
    };
  }

  createPropertyAssignment(
    { value, language }: CreatePropertyAssignmentInput<RelationshipEntry>,
    shouldValidateForRequired = false
  ): RelationshipPropertyAssignment {
    const deduplicated = ArrayUtils.deduplicate(value, item => {
      const trimmed = item.value.trim();
      if (trimmed) {
        return trimmed;
      }
      return entryCarriesAttributes(item) ? `${trimmed}\0` : trimmed;
    });

    const parsed = createSchema(shouldValidateForRequired ? this.required : false).parse({
      value: deduplicated,
      language,
    });

    return {
      name: this.name,
      type: this.type,
      value: parsed.value as RelationshipEntry[],
      language: parsed.language as LanguageISO6391,
      isTranslatable: this.isTranslatable,
    };
  }

  validatePropertyAssignment(property: RelationshipPropertyAssignment): void {
    createSchema(this.required).parse(property);
  }

  static create(props: Omit<Props, 'type'>) {
    return new V1RelationshipProperty(
      props.id,
      props?.name!,
      props.label,
      props.relationType,
      props.template,
      props.content,
      props.inherit?.property,
      props.inherit,
      props.noLabel,
      props.required,
      props.showInCard,
      props.filter,
      props.defaultfilter,
      props.prioritySorting
    );
  }
}

export { V1RelationshipProperty };
export type { Props as V1RelationshipPropertyProps };
