import { Template } from './Template.js';
import type { Params } from './Template.js';

type FieldErrorInit = {
  /** Dotted path to the offending field, e.g. `metadata.date`; empty for the whole input. */
  pointer: string;
  /** Stable identifier of the failure; the translation key. */
  type: string;
  /** English text with `{placeholders}`. */
  template: string;
  params?: Params;
};

type FieldError = FieldErrorInit & {
  /** `template` with `params` filled in. */
  message: string;
};

type ValidationErrorOptions = {
  /** Stable identifier of the rule that failed, for code that branches on it. */
  code?: string;
  cause?: unknown;
};

/**
 * Input failed validation. Carries every offending field, not only the first. With a `code` it is
 * the failure of one named rule, and its message is that rule's text.
 */
class ValidationError extends Error {
  readonly code?: string;

  readonly errors: FieldError[];

  constructor(fields: FieldErrorInit[], { code, cause }: ValidationErrorOptions = {}) {
    const errors = fields.map(field => ({
      ...field,
      message: Template.interpolate(field.template, field.params),
    }));
    super(code ? errors.map(({ message }) => message).join('\n') : 'validation failed', { cause });
    this.name = new.target.name;
    this.code = code;
    this.errors = errors;
  }
}

export { ValidationError };
export type { FieldError, FieldErrorInit };
