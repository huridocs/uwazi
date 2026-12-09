import React, { type Ref } from 'react';
import { InputField } from '../InputField.js';
import { hasBound } from './rangeTimestamp.js';

type DateRangeBoundFieldProps = {
  id: string;
  value?: number;
  placeholder: string;
  disabled?: boolean;
  hasErrors: boolean;
  fieldStyles: string;
  inputRef: Ref<HTMLInputElement>;
  onClearBound?: () => void;
};

const DateRangeBoundField = ({
  id,
  value,
  placeholder,
  disabled,
  hasErrors,
  fieldStyles,
  inputRef,
  onClearBound,
}: DateRangeBoundFieldProps) => (
  <div className="relative">
    <div className="absolute inset-y-0 flex items-center pointer-events-none inset-s-0 ps-3">
      <svg
        className="z-3 h-4 w-4 text-(--color-theme-control-text-muted)"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
        fill="currentColor"
        viewBox="0 0 20 20"
      >
        <path d="M20 4a2 2 0 0 0-2-2h-2V1a1 1 0 0 0-2 0v1h-3V1a1 1 0 0 0-2 0v1H6V1a1 1 0 0 0-2 0v1H2a2 2 0 0 0-2 2v2h20V4ZM0 18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8H0v10Zm5-8h10a1 1 0 0 1 0 2H5a1 1 0 0 1 0-2Z" />
      </svg>
    </div>
    <InputField
      id={id}
      // @ts-ignore
      datepicker
      datepicker-autohide
      datepicker-buttons
      datepicker-autoselect-today
      type="text"
      disabled={disabled}
      hasErrors={hasErrors}
      className={`[&>div>*:nth-child(odd)]:bg-transparent [&>div>*:nth-child(odd)]:border-0 [&>div>*:nth-child(odd)]:pl-8 ${fieldStyles}`}
      placeholder={placeholder}
      ref={inputRef}
      showClear={hasBound(value)}
      clearFieldAction={onClearBound}
    />
  </div>
);

export type { DateRangeBoundFieldProps };
export { DateRangeBoundField };
