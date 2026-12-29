import React from 'react';
import {
  Controller,
  FieldValues,
  Path,
  RegisterOptions,
  useFormContext,
  useFormState,
} from 'react-hook-form';
import { Translate } from '#app/I18N/index.js';
import { DatePicker } from '#V2/Components/Forms/DatePicker/DatePicker.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { EntityFieldError, getFieldErrorState } from '../functions/fieldErrorState.js';
import { EntityPdfFillField, type PdfFillTarget } from './EntityPdfFillField.js';

type DateFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
  pdfFill?: PdfFillTarget;
};

const DateField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
  pdfFill,
}: DateFieldProps<TFormValues>) => {
  const { control, setValue, getFieldState } = useFormContext<TFormValues>();
  const formState = useFormState({ control, name: field, exact: true });
  const { showError, message } = getFieldErrorState(getFieldState(field, formState));

  return (
    <EntityPdfFillField
      field={field}
      setValue={setValue}
      label={label}
      disabled={disabled}
      pdfFill={pdfFill}
      placement="beside"
      message={<EntityFieldError showError={showError} message={message} />}
    >
      {slot => (
        <Controller
          control={control}
          name={field}
          rules={registerOptions}
          render={({ field: { onChange, onBlur, value, ref } }) => {
            const canClear = !disabled && typeof value === 'number';

            return (
              <DatePicker
                id={field}
                name={field}
                hideLabel={false}
                label={
                  <>
                    <Translate context={context}>{label}</Translate>
                    {registerOptions?.required && '*'}
                  </>
                }
                labelAccessory={slot?.labelAccessory}
                latched={slot?.latched}
                disabled={disabled}
                hasErrors={showError}
                value={toPickerMs(typeof value === 'number' ? value : null)}
                clearFieldAction={canClear ? () => onChange(null) : undefined}
                onBlur={onBlur}
                onFocus={() => slot?.onFocus()}
                onClick={slot?.onClick}
                onChange={timestamp => onChange(fromPickerMs(timestamp, false))}
                ref={ref}
              />
            );
          }}
        />
      )}
    </EntityPdfFillField>
  );
};

export { DateField };
