import React, { type CSSProperties, type Ref } from 'react';
import { XMarkIcon } from '@heroicons/react/20/solid';
import { Translate } from '#app/I18N/index.js';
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
  onBlur?: () => void;
  ariaLabel?: string;
};

const boundFieldStyle = (hasErrors: boolean): CSSProperties => ({
  borderColor: hasErrors
    ? 'var(--color-theme-control-border-error)'
    : 'var(--color-theme-control-border)',
  backgroundColor: hasErrors
    ? 'var(--color-theme-control-bg-error)'
    : 'var(--color-theme-control-bg)',
  color: hasErrors ? 'var(--color-theme-control-text-error)' : 'var(--color-theme-control-text)',
});

const DateRangeBoundField = ({
  id,
  value,
  placeholder,
  disabled,
  hasErrors,
  fieldStyles,
  inputRef,
  onClearBound,
  onBlur,
  ariaLabel,
}: DateRangeBoundFieldProps) => {
  const showClear = Boolean(onClearBound) && hasBound(value);
  return (
    <div className="relative min-w-0 flex-1">
      <input
        id={id}
        // @ts-ignore
        datepicker
        datepicker-autohide
        datepicker-buttons
        datepicker-autoselect-today
        type="text"
        disabled={disabled}
        ref={inputRef}
        aria-label={ariaLabel}
        onBlur={onBlur}
        placeholder={placeholder}
        className={`block w-full rounded-lg border p-2.5 text-sm placeholder:text-(--color-theme-control-placeholder) focus:outline-hidden disabled:text-(--color-theme-control-text-disabled) ${
          hasErrors
            ? 'focus:border-(--color-theme-control-border-error) focus:[box-shadow:0_0_0_4px_var(--color-theme-control-error-ring)]'
            : 'focus:border-(--color-theme-accent-supporting) focus:[box-shadow:0_0_0_4px_color-mix(in_srgb,var(--color-theme-accent-supporting)_25%,transparent)]'
        } ${showClear ? 'pr-16' : 'pr-10'} ${fieldStyles}`}
        style={boundFieldStyle(hasErrors)}
      />
      {showClear ? (
        <button
          type="button"
          onClick={onClearBound}
          disabled={disabled}
          data-testid="clear-field-button"
          className="absolute right-8 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-(--color-theme-control-clear-fg) hover:cursor-pointer hover:text-(--color-theme-control-clear-hover-fg) focus:outline-hidden disabled:opacity-50"
        >
          <XMarkIcon className="h-3.5 w-3.5" />
          <Translate className="sr-only">Clear</Translate>
        </button>
      ) : null}
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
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
  );
};

export type { DateRangeBoundFieldProps };
export { DateRangeBoundField };
