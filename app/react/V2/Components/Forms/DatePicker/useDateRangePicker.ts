import { useEffect, useRef, type MutableRefObject, type ReactNode } from 'react';
import uniqueID from '#shared/uniqueID.js';
import { validateLocale } from './datePickerLocale.js';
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

const useBoundRefs = (from?: number, to?: number) => {
  const fromBoundRef = useRef(from);
  const toBoundRef = useRef(to);
  fromBoundRef.current = from;
  toBoundRef.current = to;
  return { fromBoundRef, toBoundRef };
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
  const syncingRef = useRef(false);
  onFromRef.current = onFromDateSelected;
  onToRef.current = onToDateSelected;
  return { divRef, fromRef, toRef, onFromRef, onToRef, pickerRef, syncingRef };
};

const emitUnlessSyncing = (
  syncingRef: MutableRefObject<boolean>,
  handler: SelectedHandler,
  timestamp: number | null
) => {
  if (syncingRef.current) {
    return;
  }
  handler?.(timestamp);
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
  const instanceId = useRef(`drp${uniqueID()}`).current;
  const rangeId = id ?? instanceId;
  const containerId = `${instanceId}-tw-container`;
  const { divRef, fromRef, toRef, onFromRef, onToRef, pickerRef, syncingRef } = usePickerElements(
    onFromDateSelected,
    onToDateSelected
  );
  const { fromBoundRef, toBoundRef } = useBoundRefs(from, to);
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
      onFromDateSelected: timestamp => emitUnlessSyncing(syncingRef, onFromRef.current, timestamp),
      onToDateSelected: timestamp => emitUnlessSyncing(syncingRef, onToRef.current, timestamp),
    });
    pickerRef.current = mounted.picker;
    syncingRef.current = true;
    try {
      syncDates(mounted.picker, fromBoundRef.current, toBoundRef.current);
    } finally {
      syncingRef.current = false;
    }
    return () => {
      mounted.stop();
      pickerRef.current = null;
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
    syncingRef,
    fromBoundRef,
    toBoundRef,
  ]);

  useEffect(() => {
    syncingRef.current = true;
    try {
      syncDates(pickerRef.current, from, to);
    } finally {
      syncingRef.current = false;
    }
  }, [from, to, pickerRef, syncingRef]);

  return {
    instanceId: rangeId,
    containerId,
    divRef,
    fromRef,
    toRef,
    fieldError: Boolean(hasErrors || errorMessage),
    clearFrom: hasBound(from) ? () => onClear('from') : undefined,
    clearTo: hasBound(to) ? () => onClear('to') : undefined,
  };
};

export { useDateRangePicker };
