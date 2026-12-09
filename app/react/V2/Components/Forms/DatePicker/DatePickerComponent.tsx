import React, { CSSProperties, Ref, useImperativeHandle } from 'react';
import { XMarkIcon } from '@heroicons/react/20/solid';
import 'flowbite/dist/flowbite.min.css';
import './datepickerV2.css';
import { Translate } from '#app/I18N/index.js';
import { Label } from '../Label.js';
import { InputError } from '../InputError.js';
import { dateFormatPlaceholder } from './dateFormatPlaceholder.js';
import { DatePickerPortal } from './DatePickerPortal.js';
import { hasBound } from './rangeTimestamp.js';
import { useDatePicker } from './useDatePicker.js';
import { useResolvedDatePickerChrome } from './useResolvedDatePickerChrome.js';

interface DatePickerProps {
  dateFormat?: string;
  language?: string;
  labelToday?: string;
  labelClear?: string;
  id?: string;
  label?: string | React.ReactNode;
  disabled?: boolean;
  hideLabel?: boolean;
  placeholder?: string;
  hasErrors?: boolean;
  errorMessage?: string | React.ReactNode;
  value?: number;
  inputClassName?: string;
  autoComplete?: 'on' | 'off';
  name?: string;
  clearFieldAction?: () => void;
  onChange?: (timestamp: number | null) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  onClick?: () => void;
  className?: string;
  labelAccessory?: React.ReactNode;
  latched?: boolean;
}

const fieldChromeStyle = (showError: boolean): CSSProperties => ({
  borderColor: showError
    ? 'var(--color-theme-control-border-error)'
    : 'var(--color-theme-control-border)',
  backgroundColor: showError
    ? 'var(--color-theme-control-bg-error)'
    : 'var(--color-theme-control-bg)',
  color: showError ? 'var(--color-theme-control-text-error)' : 'var(--color-theme-control-text)',
});

const DatePickerComponent = React.forwardRef(
  (
    {
      labelToday,
      labelClear,
      label = '',
      disabled = false,
      placeholder,
      hasErrors = false,
      errorMessage = '',
      value,
      autoComplete = 'off',
      id,
      language,
      dateFormat,
      hideLabel = true,
      inputClassName = '',
      className = '',
      name = 'datePicker',
      onChange,
      onBlur,
      onFocus,
      onClick,
      clearFieldAction,
      labelAccessory,
      latched = false,
    }: DatePickerProps,
    forwardedRef: Ref<HTMLInputElement | null>
  ) => {
    const chrome = useResolvedDatePickerChrome({ language, dateFormat, labelToday, labelClear });
    const picker = useDatePicker({
      id,
      language: chrome.language,
      labelToday: chrome.labelToday,
      labelClear: chrome.labelClear,
      dateFormat: chrome.dateFormat,
      value,
      onChange,
    });
    useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
      forwardedRef,
      () => picker.inputRef.current
    );
    const showError = Boolean(hasErrors || errorMessage);
    const showClear = Boolean(clearFieldAction) && hasBound(value);
    const fieldStyles = `${inputClassName || ''} ${showError ? 'border-2' : ''} rounded-lg`;

    return (
      <div className="tw-content tw-content--chrome">
        <DatePickerPortal id={picker.containerId} className={className} />
        <div className="tw-datepicker flex flex-col gap-1.5">
          <Label htmlFor={picker.instanceId} hideLabel={hideLabel} hasErrors={showError}>
            {label}
            {labelAccessory}
          </Label>
          <div className="relative w-full min-w-0">
            <input
              id={picker.instanceId}
              // @ts-ignore
              datepicker="true"
              datepicker-autohide="true"
              datepicker-buttons="true"
              datepicker-autoselect-today="true"
              type="text"
              lang={picker.locale}
              name={name}
              ref={picker.inputRef}
              disabled={disabled}
              onBlur={onBlur}
              onFocus={onFocus}
              onClick={onClick}
              data-latched={latched || undefined}
              className={`block w-full flex-1 border p-2.5 text-sm placeholder:text-(--color-theme-control-placeholder) focus:outline-hidden ${
                showError
                  ? 'focus:border-(--color-theme-control-border-error) focus:[box-shadow:0_0_0_4px_var(--color-theme-control-error-ring)]'
                  : 'focus:border-(--color-theme-accent-supporting) focus:[box-shadow:0_0_0_4px_color-mix(in_srgb,var(--color-theme-accent-supporting)_25%,transparent)]'
              } ${showClear ? 'pr-16' : 'pr-10'} ${fieldStyles} disabled:text-(--color-theme-control-text-disabled)`}
              style={fieldChromeStyle(showError)}
              placeholder={placeholder ?? dateFormatPlaceholder(chrome.dateFormat)}
              autoComplete={autoComplete}
            />
            {showClear ? (
              <button
                type="button"
                onClick={clearFieldAction}
                disabled={disabled}
                data-testid="clear-field-button"
                className="absolute right-8 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md hover:cursor-pointer focus:outline-hidden enabled:hover:text-ink-secondary disabled:opacity-50"
              >
                <XMarkIcon className="h-3.5 w-3.5 text-ink-muted" />
                <Translate className="sr-only">Clear</Translate>
              </button>
            ) : null}
            <div className="flex absolute inset-y-0 right-0 items-center pr-3 pointer-events-none">
              <svg
                aria-hidden="true"
                className="h-5 w-5 text-(--color-theme-control-text-muted)"
                fill="currentColor"
                viewBox="0 0 20 20"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fillRule="evenodd"
                  d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>
          {errorMessage && <InputError>{errorMessage}</InputError>}
        </div>
      </div>
    );
  }
);

export type { DatePickerProps };
export { DatePickerComponent };
