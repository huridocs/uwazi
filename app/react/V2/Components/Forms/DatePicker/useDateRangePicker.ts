import { useEffect, useRef, type MutableRefObject, type ReactNode } from 'react';
import uniqueID from '#shared/uniqueID.js';
import { validateLocale } from './DatePickerComponent.js';
import { mountDateRange } from './dateRangeMount.js';
import { dateFromTimestamp, hasBound } from './rangeTimestamp.js';

type PickerInstance = ReturnType<typeof mountDateRange>['picker'];
type SelectedHandler = ((timestamp: number | null) => void) | undefined;

type UseDateRangePickerArgs = {
  id?: string;
  language?: string;
  labelToday: string;
  labelClear: string;
  dateFormat?: string;
  from?: number;
  to?: number;
  hasErrors?: boolean;
  errorMessage?: ReactNode;
  onFromDateSelected?: (timestamp: number | null) => void;
  onToDateSelected?: (timestamp: number | null) => void;
  onClear: (field: 'from' | 'to') => void;
};

const syncDates = (picker: PickerInstance | null, from?: number, to?: number) => {
  picker?.setDates(
    hasBound(from) ? dateFromTimestamp(from) : { clear: true },
    hasBound(to) ? dateFromTimestamp(to) : { clear: true }
  );
};

const clearBoundAction =
  ({
    picker,
    field,
    other,
    onClear,
  }: {
    picker: MutableRefObject<PickerInstance | null>;
    field: 'from' | 'to';
    other: number | undefined;
    onClear: (field: 'from' | 'to') => void;
  }) =>
  () => {
    if (field === 'from') {
      picker.current?.setDates({ clear: true }, dateFromTimestamp(other));
    } else {
      picker.current?.setDates(dateFromTimestamp(other), { clear: true });
    }
    onClear(field);
  };

const usePickerElements = (
  onFromDateSelected: SelectedHandler,
  onToDateSelected: SelectedHandler
) => {
  const divRef = useRef<HTMLInputElement | null>(null);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const onFromRef = useRef(onFromDateSelected);
  const onToRef = useRef(onToDateSelected);
  const pickerRef = useRef<PickerInstance | null>(null);
  onFromRef.current = onFromDateSelected;
  onToRef.current = onToDateSelected;
  return { divRef, fromRef, toRef, onFromRef, onToRef, pickerRef };
};

const useDateRangePicker = ({
  id,
  language = 'en',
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
}: UseDateRangePickerArgs) => {
  const instanceId = useRef(id ?? uniqueID()).current;
  const containerId = `${instanceId}-tw-container`;
  const { divRef, fromRef, toRef, onFromRef, onToRef, pickerRef } = usePickerElements(
    onFromDateSelected,
    onToDateSelected
  );
  const locale = validateLocale(language);

  useEffect(() => {
    const mounted = mountDateRange({
      container: divRef.current,
      calendarContainer: `#${containerId}`,
      fromEl: fromRef.current,
      toEl: toRef.current,
      locale,
      labelToday,
      labelClear,
      dateFormat,
      onFromDateSelected: timestamp => onFromRef.current?.(timestamp),
      onToDateSelected: timestamp => onToRef.current?.(timestamp),
    });
    pickerRef.current = mounted.picker;
    return () => {
      mounted.stop();
    };
  }, [
    locale,
    labelToday,
    labelClear,
    dateFormat,
    containerId,
    divRef,
    fromRef,
    toRef,
    onFromRef,
    onToRef,
    pickerRef,
  ]);

  useEffect(() => {
    syncDates(pickerRef.current, from, to);
  }, [from, to, pickerRef]);

  return {
    instanceId,
    containerId,
    divRef,
    fromRef,
    toRef,
    fieldError: Boolean(hasErrors || errorMessage),
    clearFrom: hasBound(from)
      ? clearBoundAction({ picker: pickerRef, field: 'from', other: to, onClear })
      : undefined,
    clearTo: hasBound(to)
      ? clearBoundAction({ picker: pickerRef, field: 'to', other: from, onClear })
      : undefined,
  };
};

export { useDateRangePicker };
