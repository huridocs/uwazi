type Params = Record<string, string | number | boolean>;

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * An error's English text with `{name}` placeholders. The template is the translation key; the
 * params fill it in on the server (log and fallback text) and again on the client after
 * translating.
 */
class Template {
  static interpolate(template: string, params: Params = {}): string {
    return template.replace(PLACEHOLDER, (placeholder, name: string) =>
      Object.hasOwn(params, name) ? String(params[name]) : placeholder
    );
  }
}

export { Template };
export type { Params };
