import { useCallback, useMemo } from 'react';
import { useFormContext, useWatch, type FieldPath } from 'react-hook-form';
import { translateText } from '#V2/api/translationService/index.js';
import {
  linkValueWithPart,
  attributesForTranslation,
  storedTranslationValue,
  translationEntryText,
  translationTouchedPath,
  translationValuePath,
  type LinkPart,
} from '../functions/entityTranslations.js';
import type { EditEntityFormValues } from '../functions/buildEditEntityDefaultValues.js';
import {
  prependAiTranslated,
  stripAiTranslated,
  type TranslationWriteOrigin,
} from './aiTranslatedText.js';
import { useTranslationServiceAvailability } from './TranslationServiceAvailability.js';

const formPath = (path: string) => path as FieldPath<EditEntityFormValues>;

const writtenTranslation = (value: string, origin: TranslationWriteOrigin, linkPart?: LinkPart) => {
  const text = origin === 'user' ? stripAiTranslated(value) : value;
  return linkPart === 'url' ? text.trim() : text;
};

const requestFieldTranslation = async ({
  current,
  currentValue,
  language,
  onUnavailable,
  signal,
}: {
  current: string;
  currentValue: string;
  language: string;
  onUnavailable: () => void;
  signal?: AbortSignal;
}) => {
  const [text, error] = await translateText(
    {
      text: currentValue,
      language_from: current,
      language_to: language,
    },
    { policies: { notification: false }, signal }
  );
  if (error?.kind === 'cancelled' || error?.kind === 'timeout' || error?.kind === 'network') {
    return '';
  }
  if (error) {
    onUnavailable();
    return '';
  }
  return text ? prependAiTranslated(text) : '';
};

const useWatchedTranslationValues = ({
  current,
  currentValue,
  languages,
  propertyName,
  linkPart,
}: {
  current: string | undefined;
  currentValue: string;
  languages: string[];
  propertyName: string;
  linkPart?: LinkPart;
}) => {
  const others = useMemo(
    () => languages.filter(language => language !== current),
    [current, languages]
  );
  const paths = useMemo(
    () => others.map(language => formPath(translationValuePath(language, propertyName))),
    [others, propertyName]
  );
  const watched = useWatch({ name: paths });
  return useMemo(() => {
    const watchedList = Array.isArray(watched) ? watched : [watched];
    return Object.fromEntries([
      [current ?? '', currentValue],
      ...others.map((language, index) => [
        language,
        translationEntryText(watchedList[index], linkPart),
      ]),
    ]);
  }, [current, currentValue, linkPart, others, watched]);
};

const entryWithExistingAttributes = (value: unknown, existing: unknown) => {
  const attributes = attributesForTranslation(existing);
  return [{ value, ...(attributes ? { attributes } : {}) }];
};

const useTranslationFieldHandlers = ({
  propertyName,
  current,
  currentValue,
  sourceField,
  onCurrentChange,
  languages,
  linkPart,
  linkSource,
}: {
  propertyName: string;
  current: string | undefined;
  currentValue: string;
  sourceField: string;
  onCurrentChange?: (value: string) => void;
  languages: string[];
  linkPart?: LinkPart;
  linkSource?: string;
}) => {
  const { setValue, getValues } = useFormContext<EditEntityFormValues>();
  const { markUnavailable } = useTranslationServiceAvailability();
  const values = useWatchedTranslationValues({
    current,
    currentValue,
    languages,
    propertyName,
    linkPart,
  });

  const onChange = useCallback(
    (language: string, value: string, origin: TranslationWriteOrigin = 'user') => {
      const text = writtenTranslation(value, origin, linkPart);
      if (language === current) {
        onCurrentChange?.(text);
        return;
      }
      const valuePath = formPath(translationValuePath(language, propertyName));
      const touchedPath = formPath(translationTouchedPath(language, propertyName));
      const nextValue =
        linkPart && linkSource
          ? linkValueWithPart({
              existing: storedTranslationValue(getValues(valuePath)),
              fallback: getValues(formPath(linkSource)),
              part: linkPart,
              text,
            })
          : text;
      setValue(valuePath, entryWithExistingAttributes(nextValue, getValues(valuePath)), {
        shouldDirty: true,
      });
      if (!getValues(touchedPath)) {
        setValue(touchedPath, true, { shouldDirty: true });
      }
    },
    [current, getValues, linkPart, linkSource, onCurrentChange, propertyName, setValue]
  );

  const onTranslate = useCallback(
    async (language: string, signal?: AbortSignal) => {
      if (!current) return '';
      return requestFieldTranslation({
        current,
        currentValue: String(getValues(formPath(sourceField)) ?? ''),
        language,
        onUnavailable: markUnavailable,
        signal,
      });
    },
    [current, getValues, markUnavailable, sourceField]
  );

  return { onChange, onTranslate, values };
};

export { useTranslationFieldHandlers };
