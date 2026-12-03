import { ApplicationError } from '#errors';
import type { Params } from '#errors';

export enum PXErrorCode {
  EXTRACTOR_NOT_FOUND = 'EXTRACTOR_NOT_FOUND',
  SEGMENTATION_FILES_NOT_FOUND = 'FILES_NOT_FOUND',
  DOCUMENTS_NOT_FOUND = 'DOCUMENTS_NOT_FOUND',
  TARGET_TEMPLATE_NOT_FOUND = 'TARGET_TEMPLATE_NOT_FOUND',
  SOURCE_TEMPLATE_NOT_FOUND = 'SOURCE_TEMPLATE_NOT_FOUND',
  ENTITY_NOT_FOUND = 'ENTITY_NOT_FOUND',
  SEGMENTATIONS_UNAVAILABLE = 'SEGMENTATIONS_UNAVAILABLE',
  ENTITY_INVALID = 'ENTITY_INVALID',
  TARGET_SOURCE_TEMPLATE_EQUAL = 'TARGET_SOURCE_TEMPLATE_EQUAL',
  SOURCE_ENTITY_DOES_NOT_EXIST_ANYMORE = 'SOURCE_ENTITY_DOES_NOT_EXIST_ANYMORE',
  PARAGRAPH_PROPERTY_DOES_NOT_EXIST = 'PARAGRAPH_PROPERTY_DOES_NOT_EXIST',
  PARAGRAPH_NUMBER_PROPERTY_DOES_NOT_EXIST = 'PARAGRAPH_NUMBER_PROPERTY_DOES_NOT_EXIST',
  PARAGRAPH_PROPERTY_IS_NOT_OF_RICH_TEXT = 'PARAGRAPH_PROPERTY_IS_NOT_OF_RICH_TEXT',
  PARAGRAPH_NUMBER_PROPERTY_IS_NOT_A_NUMBER = 'PARAGRAPH_NUMBER_PROPERTY_IS_NOT_A_NUMBER',
  SOURCE_RELATIONSHIP_TYPE_DOES_NOT_EXIST = 'SOURCE_RELATIONSHIP_TYPE_NOT_FOUND',
  TARGET_RELATIONSHIP_TYPE_DOES_NOT_EXIST = 'TARGET_RELATIONSHIP_TYPE_DOES_NOT_EXIST',
  INVALID_FILE_TYPE = 'INVALID_FILE_TYPE',
  DOCUMENT_IS_NOT_READY_TO_BE_USED = 'DOCUMENT_IS_NOT_READY_TO_BE_USED',
  DOCUMENT_DO_NOT_HAVE_CHANGE_CRITERIA = 'DOCUMENT_DO_NOT_HAVE_CHANGE_CRITERIA',
  DOCUMENT_DO_NOT_MEET_ENTITY_STATUS_CRITERIA = 'DOCUMENT_DO_NOT_MEET_ENTITY_STATUS_CRITERIA',
  CANNOT_MANAGE_ENTITY_STATUS_FOR_SOURCE_TEMPLATE_NOT_EXISTING = 'CANNOT_MANAGE_ENTITY_STATUS_FOR_SOURCE_TEMPLATE_NOT_EXISTING',
  CANNOT_MANAGE_ENTITY_STATUS_FOR_SOURCE_TEMPLATE_NOT_MATCHING_CRITERIA = 'CANNOT_MANAGE_ENTITY_STATUS_FOR_SOURCE_TEMPLATE_NOT_MATCHING_CRITERIA',
  EXTRACTOR_ALREADY_EXISTS = 'EXTRACTOR_ALREADY_EXISTS',
  CANNOT_DELETE_EXTRACTOR_THAT_DOES_NOT_EXIST = 'CANNOT_DELETE_EXTRACTOR_THAT_DOES_NOT_EXIST',
  SAME_SOURCE_TARGET_RELATIONTYPE = 'SAME_SOURCE_TARGET_RELATIONTYPE',
  CANNOT_CREATE_ENTITY_STATUS = 'CANNOT_CREATE_ENTITY_STATUS',
}

/**
 * The factories are the errors a user sees: their templates are translation keys. Jobs and
 * listeners build theirs in place, with text that only reaches the log.
 */
export class PXValidationError extends ApplicationError<Params> {
  static codes = PXErrorCode;

  constructor({
    code,
    template,
    params = {},
  }: {
    code: PXErrorCode;
    template: string;
    params?: Params;
  }) {
    super({ code, template, params });
  }

  static sourceRelationshipTypeNotFound() {
    return new PXValidationError({
      code: PXErrorCode.SOURCE_RELATIONSHIP_TYPE_DOES_NOT_EXIST,
      template: 'Cannot create an Extractor with a Source relationship type that does not exist',
    });
  }

  static targetRelationshipTypeNotFound() {
    return new PXValidationError({
      code: PXErrorCode.TARGET_RELATIONSHIP_TYPE_DOES_NOT_EXIST,
      template: 'Cannot create an Extractor with a Target relationship type that does not exist',
    });
  }

  static targetTemplateNotFound(id: string) {
    return new PXValidationError({
      code: PXErrorCode.TARGET_TEMPLATE_NOT_FOUND,
      template: 'Target template with id {id} was not found',
      params: { id },
    });
  }

  static sourceTemplateNotFound(id: string) {
    return new PXValidationError({
      code: PXErrorCode.SOURCE_TEMPLATE_NOT_FOUND,
      template: 'Source template with id {id} was not found',
      params: { id },
    });
  }

  static sameRelationshipTypes(id: string) {
    return new PXValidationError({
      code: PXErrorCode.SAME_SOURCE_TARGET_RELATIONTYPE,
      template:
        'Cannot create an Extractor with the same source and target relationship type: {id}',
      params: { id },
    });
  }

  static extractorAlreadyExists(sourceTemplateId: string) {
    return new PXValidationError({
      code: PXErrorCode.EXTRACTOR_ALREADY_EXISTS,
      template:
        'Cannot create an Extractor with a source template that already has an Extractor. sourceTemplateId: {sourceTemplateId}',
      params: { sourceTemplateId },
    });
  }

  static extractorToDeleteNotFound(id: string) {
    return new PXValidationError({
      code: PXErrorCode.CANNOT_DELETE_EXTRACTOR_THAT_DOES_NOT_EXIST,
      template: 'Cannot delete an Extractor that does not exist. Id: {id}',
      params: { id },
    });
  }

  static paragraphPropertyNotFound(id: string) {
    return new PXValidationError({
      code: PXErrorCode.PARAGRAPH_PROPERTY_DOES_NOT_EXIST,
      template: 'Target Template does not have a Property with the id {id}',
      params: { id },
    });
  }

  static paragraphNumberPropertyNotFound(id: string) {
    return new PXValidationError({
      code: PXErrorCode.PARAGRAPH_NUMBER_PROPERTY_DOES_NOT_EXIST,
      template: 'Target Template does not have a Property with the id {id}',
      params: { id },
    });
  }

  static paragraphPropertyIsNotRichText() {
    return new PXValidationError({
      code: PXErrorCode.PARAGRAPH_PROPERTY_IS_NOT_OF_RICH_TEXT,
      template: 'Property type which store Paragraph is not of the rich text type',
    });
  }

  static paragraphNumberPropertyIsNotNumeric() {
    return new PXValidationError({
      code: PXErrorCode.PARAGRAPH_NUMBER_PROPERTY_IS_NOT_A_NUMBER,
      template: 'Property type which store Paragraph number is not of the number type',
    });
  }

  static sameTemplates() {
    return new PXValidationError({
      code: PXErrorCode.TARGET_SOURCE_TEMPLATE_EQUAL,
      template: 'Target and Source template cannot be the same',
    });
  }
}
