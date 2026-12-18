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
import { InputField } from '#V2/Components/Forms/index.js';
import {
  EntityFieldError,
  getFieldErrorState,
  translationMessageSlot,
} from '../functions/fieldErrorState.js';
import {
  applyPdfFillFormValue,
  EntityPdfFillField,
  type PdfFillTarget,
} from './EntityPdfFillField.js';
import { EntityTranslationField } from './EntityTranslationField.js';
import { useEntityLanguageRow } from './useInstalledEntityLanguages.js';

type TextFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  type: 'text' | 'number';
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
  pdfFill?: PdfFillTarget;
  translatableName?: string;
};

const TextField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
  type,
  pdfFill,
  translatableName,
}: TextFieldProps<TFormValues>) => {
  const { register, setValue, getFieldState, control } = useFormContext<TFormValues>();
  const formState = useFormState({ control, name: field, exact: true });
  const { showError, message } = getFieldErrorState(getFieldState(field, formState));
  const registration = register(field, registerOptions);
  const watched = useWatch({ control, name: field });
  const hasValue = watched !== undefined && watched !== null && String(watched) !== '';
  const translatable = type === 'text' ? translatableName : undefined;
  const showLanguageRow = useEntityLanguageRow() && Boolean(translatable);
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
      pdfFill={pdfFill}
      message={
        showLanguageRow ? null : <EntityFieldError showError={showError} message={message} />
      }
    >
      {slot => (
        <>
          <InputField
            id={field}
            label={
              <>
                <Translate context={context}>{label}</Translate>
                {registerOptions?.required && '*'}
              </>
            }
            type={type}
            disabled={disabled}
            hasErrors={showError}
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
          {showLanguageRow && translatable ? (
            <EntityTranslationField
              propertyName={translatable}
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

export { TextField };
