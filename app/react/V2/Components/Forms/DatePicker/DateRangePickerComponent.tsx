import React, { Ref, useImperativeHandle } from 'react';
import 'flowbite/dist/flowbite.min.css';
import './datepickerV2.css';
import { t } from '#app/I18N/index.js';
import { Label } from '../Label.js';
import { InputError } from '../InputError.js';
import { DatePickerProps } from './DatePickerComponent.js';
import { DateRangeBoundField } from './DateRangeBoundField.js';
import { dateFormatPlaceholder } from './dateFormatPlaceholder.js';
import { useDateRangePicker } from './useDateRangePicker.js';
import { useResolvedDatePickerChrome } from './useResolvedDatePickerChrome.js';

interface DateRangePickerProps extends DatePickerProps {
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
      placeholderStart,
      placeholderEnd,
      hasErrors,
      errorMessage,
      id,
      language,
      dateFormat,
      hideLabel = false,
      inputClassName = '',
      className = '',
      onFromDateSelected,
      onToDateSelected,
      from,
      to,
      onBlur,
      onClear = () => {},
    }: DateRangePickerProps,
    forwardedRef: Ref<HTMLInputElement | null>
  ) => {
    const chrome = useResolvedDatePickerChrome({ language, dateFormat, labelToday, labelClear });
    const formatPlaceholder = dateFormatPlaceholder(chrome.dateFormat);
    const startPlaceholder = placeholderStart ?? formatPlaceholder;
    const endPlaceholder = placeholderEnd ?? formatPlaceholder;
    const picker = useDateRangePicker({
      id,
      language: chrome.language,
      labelToday: chrome.labelToday,
      labelClear: chrome.labelClear,
      monthsTitle: chrome.monthsTitle,
      dateFormat: chrome.dateFormat,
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
      () => picker.fromRef.current
    );

    return (
      <div className="tw-content tw-content--chrome">
        <div className={`flex flex-col gap-1.5 ${className}`} data-test-id={picker.instanceId}>
          <Label
            htmlFor={`${picker.instanceId}-from`}
            hideLabel={hideLabel}
            hasErrors={picker.fieldError}
          >
            {label}
          </Label>
          <div
            ref={picker.divRef}
            id={picker.instanceId}
            date-rangepicker="true"
            datepicker-buttons="true"
            datepicker-autoselect-today="true"
            className="flex items-center gap-2"
          >
            <DateRangeBoundField
              id={`${picker.instanceId}-from`}
              value={from}
              placeholder={startPlaceholder}
              disabled={disabled}
              hasErrors={picker.fieldError}
              fieldStyles={inputClassName}
              inputRef={picker.fromRef}
              onClearBound={picker.clearFrom}
              onBlur={onBlur}
              ariaLabel={t('System', 'From', null, false)}
            />
            <span
              aria-hidden="true"
              className="shrink-0 text-sm text-(--color-theme-control-text,var(--color-theme-text-primary))"
            >
              →
            </span>
            <DateRangeBoundField
              id={`${picker.instanceId}-to`}
              value={to}
              placeholder={endPlaceholder}
              disabled={disabled}
              hasErrors={picker.fieldError}
              fieldStyles={inputClassName}
              inputRef={picker.toRef}
              onClearBound={picker.clearTo}
              onBlur={onBlur}
              ariaLabel={t('System', 'To', null, false)}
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
