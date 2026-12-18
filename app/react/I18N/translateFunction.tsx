import React from 'react';
import { getStore } from '#shared/atomStore/index.js';
import { translationsAtom, localeAtom } from '#V2/atoms/index.js';
import translate, {
  getLocaleTranslation,
  getContext,
  applyTranslationParams,
} from '#shared/translate.js';
import { Translate, type TranslateParams } from './Translate.js';

//return type as any since there is no way to create conditional returns based on parameters
interface TranslationFunction {
  (
    contextId?: string,
    key?: string,
    text?: string | null,
    returnComponent?: boolean,
    truncate?: number,
    params?: TranslateParams
  ): any;
}

const translateAsString = ({
  contextId,
  key,
  text,
  truncate,
  params,
}: {
  contextId: string | undefined;
  key: string | undefined;
  text: string | null | undefined;
  truncate: number | undefined;
  params: TranslateParams | undefined;
}) => {
  const atomStore = getStore();
  const context = getContext(
    getLocaleTranslation(atomStore.get(translationsAtom), atomStore.get(localeAtom)),
    contextId
  );
  const translatedText = applyTranslationParams(translate(context, key, text || key), params);
  if (truncate && translatedText.length > truncate) {
    return `${translatedText.slice(0, truncate)}...`;
  }
  return translatedText;
};

const t: TranslationFunction = (...args) => {
  const [contextId, key, text, returnComponent = true, truncate, params] = args;

  if (!contextId) {
    // eslint-disable-next-line no-console
    console.warn(`You cannot translate "${key}", because context id is "${contextId}"`);
  }

  if (returnComponent) {
    return (
      <Translate context={contextId} truncate={truncate} params={params}>
        {key}
      </Translate>
    );
  }

  return translateAsString({ contextId, key, text, truncate, params });
};

export { t };
