import React, { useRef } from 'react';
import { Controller, FieldValues, Path, RegisterOptions, useFormContext } from 'react-hook-form';
import { XCircleIcon } from '@heroicons/react/24/outline';
import { Translate } from '#app/I18N/index.js';
import uniqueID from '#shared/uniqueID.js';
import { DateRangePicker } from '#V2/Components/Forms/DatePicker/DatePicker.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import {
  EntityFieldError,
  EntityFieldLabel,
  getFieldErrorState,
} from '../functions/fieldErrorState.js';
import { syncRowKeys } from '../functions/syncRowKeys.js';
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
  const entriesRef = useRef<DateRangeEntry[]>([{ value: { from: null, to: null } }]);
  const rowKeysRef = useRef<string[]>([uniqueID()]);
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
              return 'Invalid date range';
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
        render={({ field: { onChange, onBlur, value, ref }, fieldState }) => {
          const entries = toDateRangeEntries(value);
          entriesRef.current = entries;
          const rowKeys = syncRowKeys(rowKeysRef.current, entries.length);
          const hasRange = entries.some(
            entry => entry.value.from !== null || entry.value.to !== null
          );
          const { showError, message } = getFieldErrorState(fieldState);

          return (
            <>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <EntityFieldLabel
                    htmlFor={`${field}.0-from`}
                    context={context}
                    label={label}
                    required={Boolean(registerOptions?.required)}
                    showError={showError}
                  />
                  {hasRange && !disabled ? (
                    <FieldClearButton
                      onClick={() => {
                        rowKeysRef.current = [uniqueID()];
                        onChange([{ ...entries[0], value: { from: null, to: null } }]);
                      }}
                    />
                  ) : null}
                </div>
                <div className="flex flex-col gap-2">
                  {entries.map((entry, index) => {
                    const { from, to } = entry.value;

                    return (
                      <div key={rowKeys[index]} className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <DateRangePicker
                            id={`${field}.${index}`}
                            hideLabel
                            disabled={disabled}
                            hasErrors={showError}
                            from={toPickerMs(from)}
                            to={toPickerMs(to)}
                            onBlur={onBlur}
                            ref={index === 0 ? ref : undefined}
                            onFromDateSelected={timestamp => {
                              const next = entriesRef.current.map((current, currentIndex) =>
                                currentIndex === index
                                  ? {
                                      ...current,
                                      value: {
                                        from: fromPickerMs(timestamp, false),
                                        to: current.value.to,
                                      },
                                    }
                                  : current
                              );
                              entriesRef.current = next;
                              onChange(next);
                            }}
                            onToDateSelected={timestamp => {
                              const next = entriesRef.current.map((current, currentIndex) =>
                                currentIndex === index
                                  ? {
                                      ...current,
                                      value: {
                                        from: current.value.from,
                                        to: fromPickerMs(timestamp, true),
                                      },
                                    }
                                  : current
                              );
                              entriesRef.current = next;
                              onChange(next);
                            }}
                            onClear={bound => {
                              const next = entriesRef.current.map((current, currentIndex) => {
                                if (currentIndex !== index) {
                                  return current;
                                }
                                return {
                                  ...current,
                                  value:
                                    bound === 'from'
                                      ? { from: null, to: current.value.to }
                                      : { from: current.value.from, to: null },
                                };
                              });
                              entriesRef.current = next;
                              onChange(next);
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            if (entries.length === 1) {
                              rowKeysRef.current = [uniqueID()];
                              onChange([{ ...entry, value: { from: null, to: null } }]);
                              return;
                            }
                            rowKeysRef.current = rowKeys.filter(
                              (_, currentIndex) => currentIndex !== index
                            );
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
                      onClick={() => {
                        rowKeysRef.current = [...rowKeys, uniqueID()];
                        onChange([...entries, { value: { from: null, to: null } }]);
                      }}
                      className="rounded-lg border border-border px-3 py-2 text-sm"
                    >
                      <Translate>Add date</Translate>
                    </button>
                  </div>
                </div>
              </div>
              <EntityFieldError showError={showError} message={message} />
            </>
          );
        }}
      />
    </EntityField>
  );
};

export { MultiDateRangeField };
