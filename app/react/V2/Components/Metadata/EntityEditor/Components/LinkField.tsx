import React, { useEffect } from 'react';
import {
  Controller,
  FieldValues,
  Path,
  RegisterOptions,
  useFormContext,
  useWatch,
  type UseFormGetValues,
  type UseFormSetValue,
} from 'react-hook-form';
import { Translate } from '#app/I18N/index.js';
import { isAcceptableLinkUrl } from '#shared/urlValidationUtils.js';
import { InputField } from '#V2/Components/Forms/index.js';
import { Label } from '#V2/Components/Forms/Label.js';
import {
  EntityFieldError,
  getFieldErrorState,
  translationMessageSlot,
} from '../functions/fieldErrorState.js';
import type { EditEntityFormValues } from '../functions/buildEditEntityDefaultValues.js';
import { EntityField } from './EntityField.js';
import { FieldClearButton } from './FieldClearButton.js';
import { EntityTranslationField } from './EntityTranslationField.js';
import { useEntityLanguageRow } from './useInstalledEntityLanguages.js';

const clearTranslatedLink = (
  propertyName: string,
  getValues: UseFormGetValues<EditEntityFormValues>,
  setValue: UseFormSetValue<EditEntityFormValues>
) => {
  const translations = getValues('translations') ?? {};
  const touched = getValues('touchedTranslations') ?? {};
  const nextTranslations = { ...translations };
  const nextTouched = { ...touched };
  Object.entries(translations).forEach(([language, bucket]) => {
    nextTranslations[language] = {
      ...bucket,
      [propertyName]: [{ value: { label: '', url: '' } }],
    };
    nextTouched[language] = { ...(touched[language] ?? {}), [propertyName]: true };
  });
  setValue('translations', nextTranslations, { shouldDirty: true });
  setValue('touchedTranslations', nextTouched, { shouldDirty: true });
};

type LinkFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
  translatableName?: string;
};

const linkRecord = (raw: unknown) => {
  if (typeof raw !== 'object' || raw === null) return { label: '', url: '' };
  const label = 'label' in raw && typeof raw.label === 'string' ? raw.label : '';
  const url = 'url' in raw && typeof raw.url === 'string' ? raw.url : '';
  return { label, url };
};

const mainLinkMessage = (value: string, isRequired: boolean) => {
  const url = value.trim();
  if (!url) return isRequired ? 'Required' : undefined;
  return isAcceptableLinkUrl(url) ? undefined : 'Invalid URL';
};

const translationUrlInvalid = (
  propertyName: string | undefined,
  getValues: UseFormGetValues<EditEntityFormValues>
) => {
  if (!propertyName) return false;
  const translations = getValues('translations') ?? {};
  return Object.values(translations).some(bucket =>
    (bucket[propertyName] ?? []).some(entry => !isAcceptableLinkUrl(linkRecord(entry.value).url))
  );
};

const LinkField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
  translatableName,
}: LinkFieldProps<TFormValues>) => {
  const {
    control,
    getFieldState,
    clearErrors,
    getValues: readField,
  } = useFormContext<TFormValues>();
  const { getValues, setValue, control: editControl } = useFormContext<EditEntityFormValues>();
  const translations = useWatch({
    control: editControl,
    name: 'translations',
    disabled: !translatableName,
  });
  const required = Boolean(registerOptions?.required);
  const showLanguageRow = useEntityLanguageRow() && Boolean(translatableName);

  useEffect(() => {
    if (!translatableName) return;
    const { error } = getFieldState(field);
    if (
      error?.type !== 'validate' ||
      error.message !== 'Invalid URL' ||
      mainLinkMessage(linkRecord(readField(field)).url, required) ||
      translationUrlInvalid(translatableName, getValues)
    ) {
      return;
    }
    clearErrors(field);
  }, [
    clearErrors,
    field,
    getFieldState,
    getValues,
    readField,
    required,
    translatableName,
    translations,
  ]);

  return (
    <EntityField>
      <Controller
        control={control}
        name={field}
        rules={{
          ...registerOptions,
          validate: value => {
            const message = mainLinkMessage(linkRecord(value).url, required);
            if (message) return message;
            return translationUrlInvalid(translatableName, getValues) ? 'Invalid URL' : true;
          },
        }}
        render={({ field: fieldValue, fieldState }) => {
          const { label: linkLabel, url } = linkRecord(fieldValue.value);

          const { showError, message } = getFieldErrorState(fieldState);
          const translationServerError =
            fieldState.error?.type === 'server' &&
            fieldState.error.message === 'Invalid URL' &&
            translationUrlInvalid(translatableName, getValues);
          const showMainError =
            showError &&
            (Boolean(mainLinkMessage(url, required)) ||
              (fieldState.error?.type === 'server' && !translationServerError));
          const linkSource = String(field);
          const hasLink = Boolean(linkLabel) || Boolean(url);
          const commitUrl = (next: string) =>
            fieldValue.onChange({ label: linkLabel, url: next.trim() });

          return (
            <>
              <div className="flex items-start justify-between gap-2">
                <Label htmlFor={`${field}.url`} hasErrors={showMainError}>
                  <Translate context={context}>{label}</Translate>
                  {registerOptions?.required && '*'}
                </Label>
                {hasLink && !disabled ? (
                  <FieldClearButton
                    onClick={() => {
                      fieldValue.onChange({ label: '', url: '' });
                      if (translatableName)
                        clearTranslatedLink(translatableName, getValues, setValue);
                    }}
                  />
                ) : null}
              </div>
              <div className="flex flex-col gap-2 md:flex-row">
                <div className="md:w-1/3">
                  <InputField
                    id={`${field}.label`}
                    label={<Translate>Label</Translate>}
                    type="text"
                    disabled={disabled}
                    name={`${fieldValue.name}.label`}
                    value={linkLabel}
                    hasErrors={showMainError}
                    onBlur={fieldValue.onBlur}
                    labelVariant="secondary"
                    onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                      fieldValue.onChange({ label: event.target.value, url })
                    }
                  />
                </div>
                <div className="md:w-2/3">
                  <InputField
                    id={`${field}.url`}
                    label={<Translate>URL</Translate>}
                    type="text"
                    disabled={disabled}
                    name={`${fieldValue.name}.url`}
                    ref={fieldValue.ref}
                    value={url}
                    placeholder="https://"
                    hasErrors={showMainError}
                    onBlur={() => {
                      if (url.trim() !== url) commitUrl(url);
                      fieldValue.onBlur();
                    }}
                    labelVariant="secondary"
                    onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                      commitUrl(event.target.value)
                    }
                  />
                </div>
              </div>
              {showLanguageRow && translatableName ? (
                <EntityTranslationField
                  propertyName={translatableName}
                  label={label}
                  idPrefix={`${linkSource}.label`}
                  linkPart="label"
                  linkSource={linkSource}
                  messageSlot={translationMessageSlot(showMainError, message)}
                  disabled={disabled}
                  paired={{ label: `${label} URL`, idPrefix: `${linkSource}.url` }}
                />
              ) : (
                <EntityFieldError showError={showMainError} message={message} />
              )}
            </>
          );
        }}
      />
    </EntityField>
  );
};

export { LinkField };
