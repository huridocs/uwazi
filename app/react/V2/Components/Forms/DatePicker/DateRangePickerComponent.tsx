import React, { Ref, useImperativeHandle } from 'react';
import 'flowbite/dist/flowbite.min.css';
import { Label } from '../Label.js';
import { InputError } from '../InputError.js';
import { DatePickerProps } from './DatePickerComponent.js';
import { DateRangeBoundField } from './DateRangeBoundField.js';
import { useDateRangePicker } from './useDateRangePicker.js';

interface DateRangePickerProps extends Omit<DatePickerProps, 'dateFormat'> {
  dateFormat?: string;
  placeholderStart?: string;
  placeholderEnd?: string;
  onFromDateSelected?: (timestamp: number | null) => void;
  onToDateSelected?: (timestamp: number | null) => void;
  from?: number;
  to?: number;
  onClear?: (field: 'from' | 'to') => void;
}

const DateRangePickerComponent = React.forwardRef(
  (
    {
      labelToday,
      labelClear,
      label,
      disabled,
      placeholderStart = 'Select start',
      placeholderEnd = 'Select end',
      hasErrors,
      errorMessage,
      id,
      language = 'en',
      dateFormat,
      hideLabel = false,
      inputClassName = '',
      className = '',
      onFromDateSelected,
      onToDateSelected,
      from,
      to,
      onClear = () => {},
    }: DateRangePickerProps,
    forwardedRef: Ref<HTMLInputElement | null>
  ) => {
    const picker = useDateRangePicker({
      id,
      language,
      labelToday,
      labelClear,
      dateFormat,
      from,
      to,
      hasErrors,
      errorMessage,
      onFromDateSelected,
      onToDateSelected,
      onClear,
    });
    useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
      forwardedRef,
      () => picker.divRef.current
    );

    return (
      <div className="tw-content">
        <div
          id={picker.containerId}
          className={`${className} absolute tw-datepicker z-50`}
          data-test-id={picker.instanceId}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={picker.instanceId} hideLabel={hideLabel} hasErrors={picker.fieldError}>
            {label}
          </Label>
          <div
            ref={picker.divRef}
            id={picker.instanceId}
            date-rangepicker="true"
            datepicker-buttons="true"
            datepicker-autoselect-today="true"
            className="flex items-center gap-4"
          >
            <DateRangeBoundField
              id={`${picker.instanceId}-from`}
              value={from}
              placeholder={placeholderStart}
              disabled={disabled}
              hasErrors={picker.fieldError}
              fieldStyles={inputClassName}
              inputRef={picker.fromRef}
              onClearBound={picker.clearFrom}
            />
            <DateRangeBoundField
              id={`${picker.instanceId}-to`}
              value={to}
              placeholder={placeholderEnd}
              disabled={disabled}
              hasErrors={picker.fieldError}
              fieldStyles={inputClassName}
              inputRef={picker.toRef}
              onClearBound={picker.clearTo}
            />
          </div>
          {errorMessage && <InputError>{errorMessage}</InputError>}
        </div>
      </div>
    );
  }
);

export type { DateRangePickerProps };
export { DateRangePickerComponent };
