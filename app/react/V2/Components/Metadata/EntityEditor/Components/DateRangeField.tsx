import React, { useRef } from 'react';
import { Controller, FieldValues, Path, RegisterOptions, useFormContext } from 'react-hook-form';
import { DateRangePicker } from '#V2/Components/Forms/DatePicker/DatePicker.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { useDatePickerChrome } from '#V2/Components/Forms/DatePicker/useDatePickerChrome.js';
import {
  EntityFieldError,
  EntityFieldLabel,
  getFieldErrorState,
} from '../functions/fieldErrorState.js';
import { EntityField } from './EntityField.js';
import { FieldClearButton } from './FieldClearButton.js';

type DateRangeFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
};

type RangeValue = { from: number | null; to: number | null };

const toRangeValue = (value: RangeValue | undefined): RangeValue => ({
  from: value?.from ?? null,
  to: value?.to ?? null,
});

const DateRangeField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
}: DateRangeFieldProps<TFormValues>) => {
  const { control } = useFormContext<TFormValues>();
  const chrome = useDatePickerChrome();
  const rangeRef = useRef<RangeValue>({ from: null, to: null });
  const required = Boolean(registerOptions?.required);

  return (
    <EntityField>
      <Controller
        control={control}
        name={field}
        rules={{
          ...registerOptions,
          required: required ? 'Required' : false,
        }}
        render={({ field: { onChange, onBlur, value, ref }, fieldState }) => {
          const range = toRangeValue(value);
          rangeRef.current = range;
          const hasRange = typeof range.from === 'number' || typeof range.to === 'number';
          const { showError, message } = getFieldErrorState(fieldState);

          return (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <EntityFieldLabel
                  htmlFor={`${field}-from`}
                  context={context}
                  label={label}
                  required={Boolean(registerOptions?.required)}
                  showError={showError}
                />
                {hasRange && !disabled ? (
                  <FieldClearButton onClick={() => onChange({ from: null, to: null })} />
                ) : null}
              </div>
              <DateRangePicker
                id={field}
                hideLabel
                language={chrome.language}
                dateFormat={chrome.dateFormat}
                labelToday={chrome.labelToday}
                labelClear={chrome.labelClear}
                disabled={disabled}
                hasErrors={showError}
                from={toPickerMs(range.from)}
                to={toPickerMs(range.to)}
                onBlur={onBlur}
                ref={ref}
                onFromDateSelected={timestamp =>
                  onChange({
                    from: fromPickerMs(timestamp, false),
                    to: rangeRef.current.to,
                  })
                }
                onToDateSelected={timestamp =>
                  onChange({
                    from: rangeRef.current.from,
                    to: fromPickerMs(timestamp, true),
                  })
                }
                onClear={bound => {
                  const { from, to } = rangeRef.current;
                  onChange(bound === 'from' ? { from: null, to } : { from, to: null });
                }}
              />
              <EntityFieldError showError={showError} message={message} />
            </div>
          );
        }}
      />
    </EntityField>
  );
};

export { DateRangeField };
