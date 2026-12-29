/* eslint-disable max-lines */
// eslint-disable-next-line max-classes-per-file
import { ApplicationError, ValidationError } from '#errors';
import type { Params } from '#errors';
import { Property } from '#api/core/domain/template/Property.js';
import { Template } from '#api/core/domain/template/Template.js';
import { V1RelationshipProperty } from '#api/core/domain/template/V1RelationshipProperty.js';
import { AbstractSelectProperty } from './select/AbstractSelectProperty.js';
import { NestedPropertyProps } from './NestedProperty.js';

export class PropertyTypeInvalidTypeError extends ApplicationError<{
  propertyName: string;
  type: string;
}> {
  constructor(type: string, propertyName: string) {
    super({
      code: 'template.property.title_property_have_invalid_type_error',
      template: 'The following type is not valid for {propertyName}. Type = {type}',
      params: { propertyName, type },
    });
  }
}

export class PropertyNotFoundError extends ApplicationError<{ propertyName: string }> {
  constructor(propertyName: string) {
    super({
      code: 'template.property.title_property_not_found_error',
      template: 'The following Property was not found. PropertyName = {propertyName}',
      params: { propertyName },
    });
  }
}

export class TitlePropertyInvalidNameError extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({
      code: 'template.property.title_property_have_invalid_name_error',
      template: 'The following PropertyName is not valid for TitleProperty. PropertyName = {name}',
      params: { name },
    });
  }
}

export class CreationDatePropertyInvalidTypeError extends ApplicationError<{ type: string }> {
  constructor(type: string) {
    super({
      code: 'template.property.creation_date_property_have_invalid_type_error',
      template: 'The following type is not valid for CreationDateProperty. Type = {type}',
      params: { type },
    });
  }
}

export class CreationDatePropertyInvalidNameError extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({
      code: 'template.property.creation_date_property_have_invalid_name_error',
      template:
        'The following PropertyName is not valid for CreationDateProperty. PropertyName = {name}',
      params: { name },
    });
  }
}

export class ModifiedDatePropertyInvalidTypeError extends ApplicationError<{ type: string }> {
  constructor(type: string) {
    super({
      code: 'template.property.modified_date_property_have_invalid_type_error',
      template: 'The following type is not valid for ModifiedDateProperty. Type = {type}',
      params: { type },
    });
  }
}

export class ModifiedDatePropertyInvalidNameError extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({
      code: 'template.property.modified_date_property_have_invalid_name_error',
      template:
        'The following PropertyName is not valid for CreationDateProperty. PropertyName = {name}',
      params: { name },
    });
  }
}

export class CommonPropertyInvalidError extends ApplicationError {
  constructor() {
    super({
      code: 'template.property.common_property_have_invalid_property_error',
      template:
        'You have tried to create a CommonProperty with wrong properties. isCommonProperty = false',
    });
  }
}

export class InvalidStyleTypeError extends ApplicationError<{ type: string }> {
  constructor(type: string) {
    super({
      code: 'template.property.invalid_style_type_error',
      template: 'The following style type is not valid for Image Property. Type = {type}',
      params: { type },
    });
  }
}

export class TemplateWithDuplicatedPropertyError extends ValidationError {
  constructor(property: Property, conflictingProperty?: Property) {
    super(
      [
        conflictingProperty
          ? {
              pointer: '',
              type: 'template.duplicated_property_name.conflict',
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
              pointer: '',
              type: 'template.duplicated_property_name',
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
          type: 'noDeleteInheritedProperty',
          template:
            'Properties can not be deleted because are being inherited: [properties={properties}]',
          params: { properties: properties.map(p => p.name).join(',') },
        },
      ],
      { code: 'template.property.delete.being_inherited' }
    );
  }
}

export class PropertyTypeMismatchError extends ApplicationError<{
  existingName: string;
  existingType: string;
  attemptedType: string;
}> {
  constructor(existing: Property, attempted: Property) {
    super({
      code: 'template.property.property_type_mismatch_error',
      template:
        'Property with the name "{existingName}" must have type "{existingType}", but type "{attemptedType}" was provided.',
      params: {
        existingName: existing.name,
        existingType: existing.type,
        attemptedType: attempted.type,
      },
    });
  }
}

export class PropertyThesaurusMismatchError extends ApplicationError<{
  existingName: string;
  existingContent: string;
  attemptedContent: string;
}> {
  constructor(existing: AbstractSelectProperty, attempted: AbstractSelectProperty) {
    super({
      code: 'template.property.thesaurus_mismatch_error',
      template:
        'Property with the name "{existingName}" has a thesaurus mismatch. It must be linked to {existingContent} thesaurus, but a link to {attemptedContent} thesaurus was provided.',
      params: {
        existingName: existing.name,
        existingContent: existing.content,
        attemptedContent: attempted.content,
      },
    });
  }
}

export class PropertyInheritedTypeMismatchError extends ApplicationError<Params> {
  constructor(existing: V1RelationshipProperty, attempted: V1RelationshipProperty) {
    super(
      PropertyInheritedTypeMismatchError.describe(
        existing.name,
        existing.inherit?.type,
        attempted.inherit?.type
      )
    );
  }

  private static describe(
    name: string,
    existingType?: string,
    attemptedType?: string
  ): { code: string; template: string; params: Params } {
    if (existingType && attemptedType) {
      return {
        code: 'template.property.inherited_type_mismatch_error',
        template:
          'Property with the name "{name}" has an inheritance mismatch. It must inherit the property "{existingType}", but a configuration to inherit the property "{attemptedType}" was provided.',
        params: { name, existingType, attemptedType },
      };
    }
    if (existingType) {
      return {
        code: 'template.property.inherited_type_mismatch_error.expected_inheritance',
        template:
          'Property with the name "{name}" has an inheritance mismatch. It must inherit the property "{existingType}", but a configuration to not inherit any property was provided.',
        params: { name, existingType },
      };
    }
    return {
      code: 'template.property.inherited_type_mismatch_error.unexpected_inheritance',
      template:
        'Property with the name "{name}" has an inheritance mismatch. It must not inherit any property, but a configuration to inherit the property "{attemptedType}" was provided.',
      params: { name, attemptedType: attemptedType ?? '' },
    };
  }
}

export class PropertyRelationTypeMismatchError extends ApplicationError<Params> {
  constructor(
    _existing: V1RelationshipProperty,
    attempted: V1RelationshipProperty,
    existingTemplateName?: string
  ) {
    const { label } = attempted;
    super(
      existingTemplateName
        ? {
            code: 'template.property.relation_type_mismatch_error',
            template:
              '"{label}" uses a different relationship type than the property with the same name in "{existingTemplateName}". Properties with the same name must use the same relationship type and related template. Rename this property to save the template.',
            params: { label, existingTemplateName },
          }
        : {
            code: 'template.property.relation_type_mismatch_error.another_template',
            template:
              '"{label}" uses a different relationship type than the property with the same name in another template. Properties with the same name must use the same relationship type and related template. Rename this property to save the template.',
            params: { label },
          }
    );
  }
}

export class PropertyRelatedTemplateMismatchError extends ApplicationError<Params> {
  constructor(
    _existing: V1RelationshipProperty,
    attempted: V1RelationshipProperty,
    existingTemplateName?: string
  ) {
    const { label } = attempted;
    super(
      existingTemplateName
        ? {
            code: 'template.property.related_template_mismatch_error',
            template:
              '"{label}" links to a different template than the property with the same name in "{existingTemplateName}". Properties with the same name must use the same relationship type and related template. Rename this property to save the template.',
            params: { label, existingTemplateName },
          }
        : {
            code: 'template.property.related_template_mismatch_error.another_template',
            template:
              '"{label}" links to a different template than the property with the same name in another template. Properties with the same name must use the same relationship type and related template. Rename this property to save the template.',
            params: { label },
          }
    );
  }
}

export class TemplateWithDuplicatedNameOnTheSystemError extends ApplicationError<{
  templateName: string;
}> {
  constructor(template: Template) {
    super({
      code: 'template.property.property_not_unique_on_the_system_error',
      template: 'The following Template has a used Name on the system. Name = {templateName}',
      params: { templateName: template.name },
    });
  }
}

export class TemplateWithMissingCommonProperty extends ApplicationError<{ type: string }> {
  constructor(type: string) {
    super({
      code: 'template.template.template_with_missing_common_property_error',
      template: 'Template has the missing Property. Type = {type}',
      params: { type },
    });
  }
}

export class FieldIsRequiredError extends ApplicationError<{ fieldName: string }> {
  constructor(fieldName: string) {
    super({
      code: 'template.field_is_required_error',
      template: 'The following field is required. Field = {fieldName}',
      params: { fieldName },
    });
  }
}

export class SelectPropertyWithInvalidThesaurusError extends ApplicationError<{
  thesaurusId: string;
}> {
  constructor(thesaurusId: string) {
    super({
      code: 'template.property.select_property_with_invalid_thesaurus_error',
      template: 'The following Thesaurus does not exist. Thesaurus Id = {thesaurusId}',
      params: { thesaurusId },
    });
  }
}

export class RelationshipTypeDoesNotExistError extends ApplicationError<{ relationType: string }> {
  constructor(relationType: string) {
    super({
      code: 'template.property.relationship_type_does_not_exist_error',
      template: 'The Relationship Type with Id "{relationType}" was not found.',
      params: { relationType },
    });
  }
}

export class TemplateDoesNotExistError extends ApplicationError<{ templateId: string }> {
  constructor(templateId: string) {
    super({
      code: 'template.template.template_does_not_exist_error',
      template: 'The Template with Id "{templateId}" was not found.',
      params: { templateId },
    });
  }
}
export class DefaultTemplateNotFoundError extends ApplicationError {
  constructor() {
    super({
      code: 'template.default_not_found',
      template: 'A default template is required, but none is configured in the system.',
    });
  }
}

export class RelationshipTargetPropertyNotFoundError extends ApplicationError<{
  propertyId: string;
  templateId: string;
}> {
  constructor(propertyId: string, templateId: string) {
    super({
      code: 'template.property.relationship_target_property_not_found_error',
      template:
        'The provided Target Property with id "{propertyId}" was not found on Template with id "{templateId}"',
      params: { propertyId, templateId },
    });
  }
}

export class RelationshipTargetTypeMismatchError extends ApplicationError<{
  providedType: string;
  existingType: string;
}> {
  constructor(providedType: string, existingType: string) {
    super({
      code: 'template.property.relationship_target_type_mismatch_error',
      template:
        'The provided Target Property type "{providedType}" does not match with the Target Template type "{existingType}"',
      params: { providedType, existingType },
    });
  }
}

export class NestedPropertyNotAvailableError extends ApplicationError<{ props: string }> {
  constructor(props: NestedPropertyProps) {
    super({
      code: 'template.property.nested_property_type_not_available_error',
      template: 'The nested Property type is not available for your organization {props}',
      params: { props: JSON.stringify(props) },
    });
  }
}

export class DefaultTemplateConflictError extends ApplicationError<{ templateId: string }> {
  constructor({
    code,
    template,
    templateId,
  }: {
    code: string;
    template: string;
    templateId: string;
  }) {
    super({ code, template, params: { templateId } });
  }

  static notTheDefault(templateId: string) {
    return new DefaultTemplateConflictError({
      code: 'template.default_template_conflict.not_the_default',
      template: 'The provided template (ID: {templateId}) is not the current default.',
      templateId,
    });
  }

  static alreadyTheDefault(templateId: string) {
    return new DefaultTemplateConflictError({
      code: 'template.default_template_conflict.already_the_default',
      template: 'Template (ID: {templateId}) is already the default.',
      templateId,
    });
  }
}

export class DefaultTemplateDeletionError extends ApplicationError {
  constructor() {
    super({
      code: 'template.cannot_delete_default',
      template:
        'The default template cannot be deleted. Please set a different template as the default before deleting this one.',
    });
  }
}

export class TemplateInUseError extends ApplicationError {
  constructor() {
    super({
      code: 'template.in_use',
      template:
        'Cannot delete a template that has existing entities. Please remove the related entities first.',
    });
  }
}

export class PropertyComparisonError extends ApplicationError {
  constructor() {
    super({
      code: 'template.property.property_comparison_error',
      template: 'Trying to compare different properties.',
    });
  }
}

export class PropertyTypeChangeError extends ApplicationError {
  constructor() {
    super({
      code: 'template.property.property_type_change_error',
      template: "Can't change property types.",
    });
  }
}

export class UnhandledPropertyTypeError extends ApplicationError<{ type: string }> {
  constructor(type: string) {
    super({
      code: 'template.template.unhandled_property_type_error',
      template: 'The following type was not handled. Type = {type}',
      params: { type },
    });
  }
}

export class PropertyNotFoundInTemplateError extends ApplicationError<{
  propertyName: string;
  templateInfo: string;
}> {
  constructor(propertyName: string, templateInfo: string) {
    super({
      code: 'template.template.property_not_found_in_template_error',
      template: 'Property with name {propertyName} not found in template {templateInfo}',
      params: { propertyName, templateInfo },
    });
  }
}

export class InvalidPropertyComparisonTypeError extends ApplicationError<{ expectedType: string }> {
  constructor(expectedType: string) {
    super({
      code: 'template.property.invalid_property_comparison_type_error',
      template: 'Can only compare with another {expectedType}',
      params: { expectedType },
    });
  }
}

export class TemplatePropertiesSwapNames extends ValidationError {
  constructor(propertyName: string) {
    super(
      [
        {
          pointer: propertyName,
          type: 'propertiesSwapNames',
          template: 'Properties cannot swap names',
        },
      ],
      { code: 'template.properties_swap_names' }
    );
  }
}

export class TemplateBeingProcessed extends ValidationError {
  constructor() {
    super(
      [
        {
          pointer: 'processing',
          type: 'templateBeingProcessed',
          template: 'template is being processed you can not update it yet',
        },
      ],
      { code: 'template.being_processed' }
    );
  }
}
