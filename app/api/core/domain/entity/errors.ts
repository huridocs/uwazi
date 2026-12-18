/* eslint-disable max-classes-per-file */
import { ApplicationError, ValidationError } from '#errors';
import { LanguageISO6391 } from '#shared/types/commonTypes.js';
import { InputFile } from '#api/core/infrastructure/files/InputFile.js';

export class EntityTranslationDoesNotExistError extends ApplicationError<{
  language: string;
  availableLanguages: string;
}> {
  constructor(language: LanguageISO6391, availableLanguages: LanguageISO6391[]) {
    super({
      code: 'entity.entity.translation_does_not_exist_error',
      template: "Translation for language '{language}' does not exist. {availableLanguages}",
      params: { language, availableLanguages: JSON.stringify(availableLanguages) },
    });
  }
}

export class EntityNotFoundError extends ApplicationError<{ sharedId: string }> {
  constructor(sharedId: string) {
    super({
      code: 'entity.entity.does_not_exist_error',
      template: "Entity with shared ID '{sharedId}' does not exist.",
      params: { sharedId },
    });
  }
}

export class CannotCreateEntityFromNonPDFError extends ApplicationError {
  constructor() {
    super({
      code: 'entity.entity.cannot_create_entity_from_non_pdf_error',
      template: 'Cannot create entity from non-PDF file.',
    });
  }
}

export class AttachmentNotFoundError extends ApplicationError<{
  index: number;
  available: string;
}> {
  constructor(index: number, available: InputFile[]) {
    super({
      code: 'entity.entity.attachment_not_found_error',
      template: "Attachment at index '{index}' was not found. {available}",
      params: { index, available: JSON.stringify(available.map(f => f.filename)) },
    });
  }
}

export class EntityTemplateDoesNotExistError extends ApplicationError<{ templateIds: string }> {
  constructor(templateIds: string[]) {
    super({
      code: 'entity.entity.template_does_not_exist_error',
      template: 'Entities reference non-existent templates: {templateIds}',
      params: { templateIds: templateIds.join(', ') },
    });
  }
}

export class RelationshipPropertyDoesNotExistError extends ApplicationError<{
  propertyName: string;
  missing: string;
}> {
  constructor(propertyName: string, missing: string[]) {
    super({
      code: 'entity.entity.relationship_property_does_not_exist_error',
      template:
        'Relationship property "{propertyName}" references non-existent entities: {missing}',
      params: { propertyName, missing: missing.join(', ') },
    });
  }
}

export class RelationshipTemplateMismatchError extends ApplicationError<{
  propertyName: string;
  expectedContent: string;
  wrongTemplate: string;
}> {
  constructor(propertyName: string, expectedContent: string, wrongTemplate: string[]) {
    super({
      code: 'entity.entity.relationship_template_mismatch_error',
      template:
        'Relationship property "{propertyName}" expects template {expectedContent}, got: {wrongTemplate}',
      params: { propertyName, expectedContent, wrongTemplate: wrongTemplate.join(', ') },
    });
  }
}

export class PropertyDoesNotExistError extends ApplicationError<{ propertyName: string }> {
  constructor(propertyName: string) {
    super({
      code: 'entity.entity.property_does_not_exist_error',
      template: 'Property {propertyName} does not exist in entity metadata',
      params: { propertyName },
    });
  }
}

export class PropertyTypeMismatchOnSetError extends ApplicationError<{
  propertyName: string;
  currentType: string;
  newType: string;
}> {
  constructor(propertyName: string, currentType: string, newType: string) {
    super({
      code: 'entity.entity.property_type_mismatch_on_set_error',
      template: 'Cannot change the type of property {propertyName} from {currentType} to {newType}',
      params: { propertyName, currentType, newType },
    });
  }
}

export class PropertyNotTranslatableError extends ValidationError {
  constructor(
    readonly language: LanguageISO6391,
    readonly property: string
  ) {
    super(
      [
        {
          pointer: '',
          type: 'propertyNotTranslatable',
          template:
            'Property "{property}" is not translatable; send it with the target language values, not under "{language}".',
          params: { language, property },
        },
      ],
      { code: 'entity.entity.property_not_translatable_error' }
    );
  }
}

export class MissingTranslatedPropertyError extends ValidationError {
  constructor(
    readonly language: LanguageISO6391,
    readonly property: string
  ) {
    super(
      [
        {
          pointer: '',
          type: 'missingTranslatedProperty',
          template: 'Translation "{language}" is missing the translatable property "{property}".',
          params: { language, property },
        },
      ],
      { code: 'entity.entity.missing_translated_property_error' }
    );
  }
}

export class RequiredTranslatedPropertyError extends ValidationError {
  constructor(
    readonly language: LanguageISO6391,
    readonly property: string
  ) {
    super(
      [
        {
          pointer: '',
          type: 'requiredTranslatedProperty',
          template:
            'Property "{property}" is required and cannot be empty in translation "{language}".',
          params: { language, property },
        },
      ],
      { code: 'entity.entity.required_translated_property_error' }
    );
  }
}
