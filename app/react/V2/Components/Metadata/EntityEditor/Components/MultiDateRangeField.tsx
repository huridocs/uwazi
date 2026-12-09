import React, { useRef } from 'react';
import { Controller, FieldValues, Path, RegisterOptions, useFormContext } from 'react-hook-form';
import { XCircleIcon } from '@heroicons/react/24/outline';
import { Translate } from '#app/I18N/index.js';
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

type MultiDateRangeFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
};

type DateRangeEntry = {
  value: {
    from: number | null;
    to: number | null;
  };
};

const toDateRangeEntries = (value: unknown): DateRangeEntry[] => {
  if (Array.isArray(value) && value.length) {
    return value as DateRangeEntry[];
  }

  return [{ value: { from: null, to: null } }];
};

const MultiDateRangeField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
}: MultiDateRangeFieldProps<TFormValues>) => {
  const { control } = useFormContext<TFormValues>();
  const chrome = useDatePickerChrome();
  const entriesRef = useRef<DateRangeEntry[]>([{ value: { from: null, to: null } }]);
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
            const entries = toDateRangeEntries(value);

            if (
              entries.some(entry => {
                if (entry.value.from === null || entry.value.to === null) {
                  return false;
                }

                return entry.value.from > entry.value.to;
              })
            ) {
              return false;
            }

            if (!required) {
              return true;
            }

            return (
              entries.some(entry => entry.value.from !== null || entry.value.to !== null) ||
              'Required'
            );
          },
        }}
        render={({ field: { onChange, value }, fieldState }) => {
          const entries = toDateRangeEntries(value);
          entriesRef.current = entries;
          const hasRange = entries.some(
            entry => entry.value.from !== null || entry.value.to !== null
          );
          const { showError, message } = getFieldErrorState(fieldState);

          return (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <EntityFieldLabel
                  htmlFor={`${field}.0`}
                  context={context}
                  label={label}
                  required={Boolean(registerOptions?.required)}
                  showError={showError}
                />
                {hasRange && !disabled ? (
                  <FieldClearButton
                    onClick={() => onChange([{ value: { from: null, to: null } }])}
                  />
                ) : null}
              </div>
              <div className="flex flex-col gap-2">
                {entries.map((entry, index) => {
                  const { from, to } = entry.value;

                  return (
                    <div
                      key={`${field}-${from ?? 'empty'}-${to ?? 'empty'}-${entries.length}`}
                      className="flex items-center gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <DateRangePicker
                          id={`${field}.${index}`}
                          hideLabel
                          language={chrome.language}
                          dateFormat={chrome.dateFormat}
                          labelToday={chrome.labelToday}
                          labelClear={chrome.labelClear}
                          disabled={disabled}
                          hasErrors={showError}
                          from={toPickerMs(from)}
                          to={toPickerMs(to)}
                          onFromDateSelected={timestamp => {
                            const latest = entriesRef.current;
                            onChange(
                              latest.map((current, currentIndex) =>
                                currentIndex === index
                                  ? {
                                      value: {
                                        from: fromPickerMs(timestamp, false),
                                        to: current.value.to,
                                      },
                                    }
                                  : current
                              )
                            );
                          }}
                          onToDateSelected={timestamp => {
                            const latest = entriesRef.current;
                            onChange(
                              latest.map((current, currentIndex) =>
                                currentIndex === index
                                  ? {
                                      value: {
                                        from: current.value.from,
                                        to: fromPickerMs(timestamp, true),
                                      },
                                    }
                                  : current
                              )
                            );
                          }}
                          onClear={bound => {
                            const latest = entriesRef.current;
                            onChange(
                              latest.map((current, currentIndex) => {
                                if (currentIndex !== index) {
                                  return current;
                                }
                                return {
                                  value:
                                    bound === 'from'
                                      ? { from: null, to: current.value.to }
                                      : { from: current.value.from, to: null },
                                };
                              })
                            );
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          if (entries.length === 1) {
                            onChange([{ value: { from: null, to: null } }]);
                            return;
                          }
                          onChange(entries.filter((_, currentIndex) => currentIndex !== index));
                        }}
                      >
                        <Translate className="sr-only">Remove</Translate>
                        <XCircleIcon className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}

                <div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange([...entries, { value: { from: null, to: null } }])}
                    className="rounded-lg border border-border px-3 py-2 text-sm"
                  >
                    <Translate>Add date</Translate>
                  </button>
                </div>
              </div>
              <EntityFieldError showError={showError} message={message} />
            </div>
          );
        }}
      />
    </EntityField>
  );
};

export { MultiDateRangeField };
