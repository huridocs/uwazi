import React, { useCallback } from 'react';
import {
  FieldValues,
  Path,
  RegisterOptions,
  useFormContext,
  useFormState,
  useWatch,
} from 'react-hook-form';
import { Translate } from '#app/I18N/index.js';
import { Textarea } from '#V2/Components/Forms/index.js';
import {
  EntityFieldError,
  getFieldErrorState,
  translationMessageSlot,
} from '../functions/fieldErrorState.js';
import { applyPdfFillFormValue, EntityPdfFillField } from './EntityPdfFillField.js';
import { EntityTranslationField } from './EntityTranslationField.js';
import { useEntityLanguageRow } from './useInstalledEntityLanguages.js';

type TitleFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
};

const TitleField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
}: TitleFieldProps<TFormValues>) => {
  const { register, setValue, getFieldState, control } = useFormContext<TFormValues>();
  const formState = useFormState({ control, name: field, exact: true });
  const { showError, message } = getFieldErrorState(getFieldState(field, formState));
  const registration = register(field, registerOptions);
  const watched = useWatch({ control, name: field });
  const hasValue = watched !== undefined && watched !== null && String(watched) !== '';
  const languageRow = useEntityLanguageRow();
  const onCurrentChange = useCallback(
    (value: string) => applyPdfFillFormValue({ setValue, field, value, shouldValidate: true }),
    [field, setValue]
  );

  return (
    <EntityPdfFillField
      field={field}
      setValue={setValue}
      label={label}
      disabled={disabled}
      pdfFill={{ name: 'title', coerceType: 'text' }}
      message={languageRow ? null : <EntityFieldError showError={showError} message={message} />}
    >
      {slot => (
        <>
          <Textarea
            id={field}
            label={
              <>
                <Translate context={context}>{label}</Translate>
                {registerOptions?.required && '*'}
              </>
            }
            disabled={disabled}
            hasErrors={showError}
            rows={2}
            centerClear
            resize="none"
            overlay={slot?.overlay}
            labelAccessory={slot?.labelAccessory}
            latched={slot?.latched}
            onClick={slot?.onClick}
            // eslint-disable-next-line react/jsx-props-no-spreading
            {...registration}
            value={String(watched ?? '')}
            clearFieldAction={
              !disabled && hasValue
                ? () => applyPdfFillFormValue({ setValue, field, value: '', shouldValidate: true })
                : undefined
            }
            onFocus={() => slot?.onFocus()}
          />
          {languageRow ? (
            <EntityTranslationField
              propertyName="title"
              label={label}
              idPrefix={String(field)}
              onCurrentChange={onCurrentChange}
              messageSlot={translationMessageSlot(showError, message)}
              disabled={disabled}
            />
          ) : null}
        </>
      )}
    </EntityPdfFillField>
  );
};

export { TitleField };
