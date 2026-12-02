/* eslint-disable max-lines */
// eslint-disable-next-line max-classes-per-file
import { ValidationError } from '#errors';
import { Property } from '#api/core/domain/template/Property.js';
import { Template } from '#api/core/domain/template/Template.js';
import { V1RelationshipProperty } from '#api/core/domain/template/V1RelationshipProperty.js';
import { DomainError } from '../error/DomainError.js';
import { AbstractSelectProperty } from './select/AbstractSelectProperty.js';
import { NestedPropertyProps } from './NestedProperty.js';

export class PropertyTypeInvalidTypeError extends DomainError {
  constructor(type: string, propertyName: string) {
    super(
      `The following type is not valid for ${propertyName}. Type = ${type}`,
      'template.property.title_property_have_invalid_type_error'
    );
  }
}

export class PropertyNotFoundError extends DomainError {
  constructor(propertyName: string) {
    super(
      `The following Property was not found. PropertyName = ${propertyName}`,
      'template.property.title_property_not_found_error'
    );
  }
}

export class TitlePropertyInvalidNameError extends DomainError {
  constructor(name: string) {
    super(
      `The following PropertyName is not valid for TitleProperty. PropertyName = ${name}`,
      'template.property.title_property_have_invalid_name_error'
    );
  }
}

export class CreationDatePropertyInvalidTypeError extends DomainError {
  constructor(type: string) {
    super(
      `The following type is not valid for CreationDateProperty. Type = ${type}`,
      'template.property.creation_date_property_have_invalid_type_error'
    );
  }
}

export class CreationDatePropertyInvalidNameError extends DomainError {
  constructor(name: string) {
    super(
      `The following PropertyName is not valid for CreationDateProperty. PropertyName = ${name}`,
      'template.property.creation_date_property_have_invalid_name_error'
    );
  }
}

export class ModifiedDatePropertyInvalidTypeError extends DomainError {
  constructor(type: string) {
    super(
      `The following type is not valid for ModifiedDateProperty. Type = ${type}`,
      'template.property.modified_date_property_have_invalid_type_error'
    );
  }
}

export class ModifiedDatePropertyInvalidNameError extends DomainError {
  constructor(name: string) {
    super(
      `The following PropertyName is not valid for CreationDateProperty. PropertyName = ${name}`,
      'template.property.modified_date_property_have_invalid_name_error'
    );
  }
}

export class CommonPropertyInvalidError extends DomainError {
  constructor() {
    super(
      'You have tried to create a CommonProperty with wrong properties. isCommonProperty = false',
      'template.property.common_property_have_invalid_property_error'
    );
  }
}

export class InvalidStyleTypeError extends DomainError {
  constructor(type: string) {
    super(
      `The following style type is not valid for Image Property. Type = ${type}`,
      'template.property.invalid_style_type_error'
    );
  }
}

export class TemplateWithDuplicatedPropertyError extends ValidationError {
  constructor(property: Property, conflictingProperty?: Property) {
    const field = { pointer: '', code: 'uniquePropertyFields' };
    super(
      [
        conflictingProperty
          ? {
              ...field,
              template:
                'Template contains duplicate property name: [name={name}]. Conflicts: "{conflictingLabel}" ({conflictingType}) and "{label}" ({type}).',
              params: {
                name: property.name,
                conflictingLabel: conflictingProperty.label,
                conflictingType: conflictingProperty.type,
                label: property.label,
                type: property.type,
              },
            }
          : {
              ...field,
              template: 'Template contains duplicate property name: [name={name}].',
              params: { name: property.name },
            },
      ],
      { code: 'template.template.template_with_duplicated_property_error' }
    );
  }
}

export class InheritedPropertyCanNotBeDeleted extends ValidationError {
  constructor(properties: Property[]) {
    super(
      [
        {
          pointer: '',
          code: 'noDeleteInheritedProperty',
          template:
            'Properties can not be deleted because are being inherited: [properties={properties}]',
          params: { properties: properties.map(p => p.name).join(',') },
        },
      ],
      { code: 'template.property.delete.being_inherited' }
    );
  }
}

export class PropertyTypeMismatchError extends DomainError {
  constructor(existing: Property, attempted: Property) {
    super(
      `Property with the name "${existing.name}" must have type "${existing.type}", but type "${attempted.type}" was provided.`,
      'template.property.property_type_mismatch_error'
    );
  }
}

export class PropertyThesaurusMismatchError extends DomainError {
  constructor(existing: AbstractSelectProperty, attempted: AbstractSelectProperty) {
    super(
      // eslint-disable-next-line max-len
      `Property with the name "${existing.name}" has a thesaurus mismatch. It must be linked to ${existing.content} thesaurus, but a link to ${attempted.content} thesaurus was provided.`,
      'template.property.thesaurus_mismatch_error'
    );
  }
}

export class PropertyInheritedTypeMismatchError extends DomainError {
  constructor(existing: V1RelationshipProperty, attempted: V1RelationshipProperty) {
    const formatInheritance = (property: V1RelationshipProperty) =>
      property.inherit?.type
        ? `inherit the property "${property.inherit.type}"`
        : 'not inherit any property';

    const message = `Property with the name "${
      existing.name
    }" has an inheritance mismatch. It must ${formatInheritance(
      existing
    )}, but a configuration to ${formatInheritance(attempted)} was provided.`;

    const code = 'template.property.inherited_type_mismatch_error';

    super(message, code);
  }
}

const relationshipMismatchMessage = (
  attempted: V1RelationshipProperty,
  difference: string,
  existingTemplateName?: string
) => {
  const where = existingTemplateName ? `"${existingTemplateName}"` : 'another template';
  return (
    `"${attempted.label}" ${difference} than the property with the same name in ${where}. ` +
    'Properties with the same name must use the same relationship type and related template. ' +
    'Rename this property to save the template.'
  );
};

export class PropertyRelationTypeMismatchError extends DomainError {
  constructor(
    _existing: V1RelationshipProperty,
    attempted: V1RelationshipProperty,
    existingTemplateName?: string
  ) {
    super(
      relationshipMismatchMessage(
        attempted,
        'uses a different relationship type',
        existingTemplateName
      ),
      'template.property.relation_type_mismatch_error'
    );
  }
}

export class PropertyRelatedTemplateMismatchError extends DomainError {
  constructor(
    _existing: V1RelationshipProperty,
    attempted: V1RelationshipProperty,
    existingTemplateName?: string
  ) {
    super(
      relationshipMismatchMessage(attempted, 'links to a different template', existingTemplateName),
      'template.property.related_template_mismatch_error'
    );
  }
}

export class TemplateWithDuplicatedNameOnTheSystemError extends DomainError {
  constructor(template: Template) {
    super(
      `The following Template has a used Name on the system. Name = ${template.name}`,
      'template.property.property_not_unique_on_the_system_error'
    );
  }
}

export class TemplateWithMissingCommonProperty extends DomainError {
  constructor(type: string) {
    super(
      `Template has the missing Property. Type = ${type}`,
      'template.template.template_with_missing_common_property_error'
    );
  }
}

export class FieldIsRequiredError extends DomainError {
  constructor(fieldName: string) {
    super(
      `The following field is required. Field = ${fieldName}`,
      'template.field_is_required_error'
    );
  }
}

export class SelectPropertyWithInvalidThesaurusError extends DomainError {
  constructor(thesaurusId: string) {
    super(
      `The following Thesaurus does not exist. Thesaurus Id = ${thesaurusId}`,
      'template.property.select_property_with_invalid_thesaurus_error'
    );
  }
}

export class RelationshipTypeDoesNotExistError extends DomainError {
  constructor(relationType: string) {
    super(
      `The Relationship Type with Id "${relationType}" was not found.`,
      'template.property.relationship_type_does_not_exist_error'
    );
  }
}

export class TemplateDoesNotExistError extends DomainError {
  constructor(templateId: string) {
    super(
      `The Template with Id "${templateId}" was not found.`,
      'template.template.template_does_not_exist_error'
    );
  }
}
export class DefaultTemplateNotFoundError extends DomainError {
  constructor() {
    super(
      'A default template is required, but none is configured in the system.',
      'template.default_not_found'
    );
  }
}

export class RelationshipTargetPropertyNotFoundError extends DomainError {
  constructor(propertyId: string, templateId: string) {
    super(
      `The provided Target Property with id "${propertyId}" was not found on Template with id "${templateId}"`,
      'template.property.relationship_target_property_not_found_error'
    );
  }
}

export class RelationshipTargetTypeMismatchError extends DomainError {
  constructor(providedType: string, existingType: string) {
    super(
      `The provided Target Property type "${providedType}" does not match with the Target Template type "${existingType}"`,
      'template.property.relationship_target_type_mismatch_error'
    );
  }
}

export class NestedPropertyNotAvailableError extends DomainError {
  constructor(props: NestedPropertyProps) {
    super(
      `The nested Property type is not available for your organization ${JSON.stringify(props)}`,
      'template.property.nested_property_type_not_available_error'
    );
  }
}

export class DefaultTemplateConflictError extends DomainError {
  constructor(message: string) {
    super(message, 'template.default_template_conflict');
  }
}

export class DefaultTemplateDeletionError extends DomainError {
  constructor() {
    const message =
      'The default template cannot be deleted. Please set a different template as the default before deleting this one.';
    const code = 'template.cannot_delete_default';
    super(message, code);
  }
}

export class TemplateInUseError extends DomainError {
  constructor() {
    const message =
      'Cannot delete a template that has existing entities. Please remove the related entities first.';
    const code = 'template.in_use';
    super(message, code);
  }
}

export class PropertyComparisonError extends DomainError {
  constructor() {
    super('Trying to compare different properties.', 'template.property.property_comparison_error');
  }
}

export class PropertyTypeChangeError extends DomainError {
  constructor() {
    super("Can't change property types.", 'template.property.property_type_change_error');
  }
}

export class UnhandledPropertyTypeError extends DomainError {
  constructor(type: string) {
    super(
      `The following type was not handled. Type = ${type}`,
      'template.template.unhandled_property_type_error'
    );
  }
}

export class PropertyNotFoundInTemplateError extends DomainError {
  constructor(propertyName: string, templateInfo: string) {
    super(
      `Property with name ${propertyName} not found in template ${templateInfo}`,
      'template.template.property_not_found_in_template_error'
    );
  }
}

export class InvalidPropertyComparisonTypeError extends DomainError {
  constructor(expectedType: string) {
    super(
      `Can only compare with another ${expectedType}`,
      'template.property.invalid_property_comparison_type_error'
    );
  }
}
