function getLocaleTranslation(translations, locale) {
  return (translations ?? []).find(d => d.locale === locale) || { contexts: [] };
}

function getContext(translation, contextId = '') {
  return (
    translation.contexts.find(ctx => ctx.id.toString() === contextId.toString()) || { values: {} }
  );
}

/**
 * Replaces `{{key}}` placeholders in text with values from params.
 * Missing / null / undefined keys are left unchanged.
 */
function applyTranslationParams(text, params) {
  if (!text || !params) {
    return text;
  }

  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(params, key)) {
      return match;
    }
    const value = params[key];
    if (value === null || value === undefined) {
      return match;
    }
    return String(value);
  });
}

export default function translate(context, key, text) {
  return context.values[key] || text;
}

export { getLocaleTranslation, getContext, applyTranslationParams };
