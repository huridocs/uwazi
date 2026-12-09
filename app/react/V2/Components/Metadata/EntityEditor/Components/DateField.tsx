import React from 'react';
import { Controller, FieldValues, Path, RegisterOptions, useFormContext } from 'react-hook-form';
import { Translate } from '#app/I18N/index.js';
import { DatePicker } from '#V2/Components/Forms/DatePicker/DatePicker.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { useDatePickerChrome } from '#V2/Components/Forms/DatePicker/useDatePickerChrome.js';
import { getFieldErrorState } from '../functions/fieldErrorState.js';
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
  const { control, setValue } = useFormContext<TFormValues>();
  const chrome = useDatePickerChrome();

  return (
    <EntityPdfFillField
      field={field}
      setValue={setValue}
      label={label}
      disabled={disabled}
      pdfFill={pdfFill}
      placement="beside"
    >
      {slot => (
        <Controller
          control={control}
          name={field}
          rules={registerOptions}
          render={({ field: { onChange, onBlur, value, ref }, fieldState }) => {
            const { showError, message } = getFieldErrorState(fieldState);
            const canClear = !disabled && typeof value === 'number';

            return (
              <DatePicker
                id={field}
                name={field}
                language={chrome.language}
                dateFormat={chrome.dateFormat}
                labelToday={chrome.labelToday}
                labelClear={chrome.labelClear}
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
                errorMessage={message}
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
