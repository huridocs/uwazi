import { ApplicationError } from '#errors';
import type { Params } from '#errors';

export enum IXErrorCode {
  TEMPLATE_MISSING = 'TEMPLATE_MISSING',
  TEMPLATES_REQUIRED = 'TEMPLATES_REQUIRED',
  PROPERTY_MISSING = 'PROPERTY_MISSING',
  SOURCE_PROPERTY_MISSING = 'SOURCE_PROPERTY_MISSING',
  PROPERTY_TYPE_NOT_ALLOWED = 'PROPERTY_TYPE_NOT_ALLOWED',
  SOURCE_REQUIRED = 'SOURCE_REQUIRED',
}

export class IXValidationError extends ApplicationError<Params> {
  static codes = IXErrorCode;

  constructor({
    code,
    template,
    params = {},
  }: {
    code: IXErrorCode;
    template: string;
    params?: Params;
  }) {
    super({ code, template, params });
  }

  static templateMissing(id: string) {
    return new IXValidationError({
      code: IXErrorCode.TEMPLATE_MISSING,
      template: 'template "{id}" does not exists',
      params: { id },
    });
  }

  static templatesRequired() {
    return new IXValidationError({
      code: IXErrorCode.TEMPLATES_REQUIRED,
      template: 'an extractor must target at least one template',
    });
  }

  static propertyMissing(property: string, templateId: string) {
    return new IXValidationError({
      code: IXErrorCode.PROPERTY_MISSING,
      template: 'property "{property}" does not exist in template "{templateId}"',
      params: { property, templateId },
    });
  }

  static sourcePropertyMissing(property: string, templateId: string) {
    return new IXValidationError({
      code: IXErrorCode.SOURCE_PROPERTY_MISSING,
      template: 'source property "{property}" does not exist in template "{templateId}"',
      params: { property, templateId },
    });
  }

  static propertyTypeNotAllowed(type: string) {
    return new IXValidationError({
      code: IXErrorCode.PROPERTY_TYPE_NOT_ALLOWED,
      template: 'property type "{type}" is not allowed',
      params: { type },
    });
  }

  static sourceRequired() {
    return new IXValidationError({
      code: IXErrorCode.SOURCE_REQUIRED,
      template: 'an extractor source must be either a pdf or a property',
    });
  }
}
