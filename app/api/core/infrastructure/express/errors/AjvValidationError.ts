import Ajv from 'ajv';
import type { ErrorObject } from 'ajv';
import { ValidationError } from '#errors';
import type { FieldErrorInit } from '#errors';
import { FieldPointer } from './FieldPointer.js';

type AjvFieldError = Partial<ErrorObject>;

/** The contract's view of data that failed its AJV schema. */
class AjvValidationError {
  static from(error: InstanceType<typeof Ajv.ValidationError>): ValidationError {
    return new ValidationError(error.errors.map(AjvValidationError.toFieldError), { cause: error });
  }

  private static toFieldError({
    instancePath = '',
    keyword = '',
    message,
    params,
  }: AjvFieldError): FieldErrorInit {
    const field = {
      pointer: FieldPointer.fromJsonPointer(instancePath),
      type: keyword,
      template: message ?? keyword,
    };

    // AJV points at the object, and its text does not say which property is the extra one.
    return keyword === 'additionalProperties' && params?.additionalProperty
      ? {
          ...field,
          template: `${field.template}: {property}`,
          params: { property: params.additionalProperty },
        }
      : field;
  }
}

export { AjvValidationError };
