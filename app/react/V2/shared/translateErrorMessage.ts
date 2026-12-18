import { Template } from '#errors';
import type { Params } from '#errors';

type ErrorText = { type?: unknown; message?: unknown; params?: unknown };

type FieldErrorText = ErrorText & { pointer?: unknown };

type ContractErrorText = ErrorText & { errors?: unknown };

/** Looks `key` up in the System translations, answering `text` when there is none. */
type TranslateKey = (key: string, text: string) => string;

type ContractNotification = {
  title?: string;
  details?: string;
};

const isParams = (value: unknown): value is Params =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFieldError = (value: unknown): value is FieldErrorText =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The text of an error of the API's error contract, translated: its `type` is the key, its
 * `message` the English text with `{placeholders}`, and its `params` fill them in. `undefined`
 * for an error without that text, so the caller keeps its own fallback.
 */
const translateErrorMessage = (
  { type, message, params }: ErrorText,
  translate: TranslateKey
): string | undefined => {
  if (typeof type !== 'string' || typeof message !== 'string') {
    return undefined;
  }
  return Template.interpolate(translate(type, message), isParams(params) ? params : {});
};

const translateFieldError = (
  fieldError: FieldErrorText,
  translate: TranslateKey
): string | undefined => {
  if (typeof fieldError.type !== 'string' || typeof fieldError.message !== 'string') {
    return undefined;
  }
  const params = isParams(fieldError.params) ? fieldError.params : {};
  const prefixedKey = `validation_error.${fieldError.type}`;
  const prefixed = translate(prefixedKey, fieldError.message);
  const resolved =
    prefixed !== fieldError.message ? prefixed : translate(fieldError.type, fieldError.message);
  return Template.interpolate(resolved, params);
};

/**
 * Title and details for a contract error notification. Application errors put the translated
 * `type` text in the title. Validation errors put each field under `validation_error.<type>`
 * (falling back to the bare field `type`) into details.
 */
const formatContractErrorNotification = (
  problem: ContractErrorText,
  translate: TranslateKey
): ContractNotification | undefined => {
  const title =
    problem.type === 'validation_error' ? undefined : translateErrorMessage(problem, translate);

  const fieldErrors = Array.isArray(problem.errors) ? problem.errors.filter(isFieldError) : [];
  const details = fieldErrors
    .map(fieldError => translateFieldError(fieldError, translate))
    .filter((line): line is string => Boolean(line))
    .join('\n');

  if (!title && !details) {
    return undefined;
  }
  return {
    ...(title ? { title } : {}),
    ...(details ? { details } : {}),
  };
};

export { formatContractErrorNotification, translateErrorMessage };
export type { ContractNotification, TranslateKey };
