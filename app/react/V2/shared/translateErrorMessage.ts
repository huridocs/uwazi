import { Template } from '#errors';
import type { Params } from '#errors';

type ErrorText = { type?: unknown; message?: unknown; params?: unknown };

/** Looks `key` up in the System translations, answering `text` when there is none. */
type TranslateKey = (key: string, text: string) => string;

const isParams = (value: unknown): value is Params =>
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

export { translateErrorMessage };
