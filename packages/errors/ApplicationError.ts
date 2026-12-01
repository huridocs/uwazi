import { Template } from './Template.js';
import type { Params } from './Template.js';

type ApplicationErrorInit<P extends Params> = {
  code: string;
  template: string;
  cause?: unknown;
} & (keyof P extends never ? { params?: P } : { params: P });

/**
 * An expected failure: the request cannot succeed as made, and the user can act on why. Thrown by
 * domain and application code. The HTTP status is decided by the controller, never here.
 *
 * - `code` is a stable identifier for code that branches on the error.
 * - `template` is the English text with `{placeholders}`, and the translation key.
 * - `params` fill the placeholders.
 */
abstract class ApplicationError<P extends Params = Record<never, never>> extends Error {
  readonly code: string;

  readonly template: string;

  readonly params: P;

  constructor({ code, template, params, cause }: ApplicationErrorInit<P>) {
    const resolved = (params ?? {}) as P;
    super(Template.interpolate(template, resolved), { cause });
    this.name = new.target.name;
    this.code = code;
    this.template = template;
    this.params = resolved;
  }
}

export { ApplicationError };
