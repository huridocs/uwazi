import React, { useRef } from 'react';
import { Controller, FieldValues, Path, RegisterOptions, useFormContext } from 'react-hook-form';
import { DateRangePicker } from '#V2/Components/Forms/DatePicker/DatePicker.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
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
          validate: value => {
            const range = toRangeValue(value);
            if (range.from !== null && range.to !== null && range.from > range.to) {
              return 'Invalid date range';
            }
            return true;
          },
        }}
        render={({ field: { onChange, onBlur, value, ref }, fieldState }) => {
          const range = toRangeValue(value);
          rangeRef.current = range;
          const hasRange = typeof range.from === 'number' || typeof range.to === 'number';
          const { showError, message } = getFieldErrorState(fieldState);

          return (
            <>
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
                  disabled={disabled}
                  hasErrors={showError}
                  from={toPickerMs(range.from)}
                  to={toPickerMs(range.to)}
                  onBlur={onBlur}
                  ref={ref}
                  onFromDateSelected={timestamp => {
                    const next = {
                      from: fromPickerMs(timestamp, false),
                      to: rangeRef.current.to,
                    };
                    rangeRef.current = next;
                    onChange(next);
                  }}
                  onToDateSelected={timestamp => {
                    const next = {
                      from: rangeRef.current.from,
                      to: fromPickerMs(timestamp, true),
                    };
                    rangeRef.current = next;
                    onChange(next);
                  }}
                  onClear={bound => {
                    const { from, to } = rangeRef.current;
                    const next = bound === 'from' ? { from: null, to } : { from, to: null };
                    rangeRef.current = next;
                    onChange(next);
                  }}
                />
              </div>
              <EntityFieldError showError={showError} message={message} />
            </>
          );
        }}
      />
    </EntityField>
  );
};

export { DateRangeField };
