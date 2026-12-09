import { useEffect, useRef, type MutableRefObject } from 'react';
import uniqueID from '#shared/uniqueID.js';
import { validateLocale } from './datePickerLocale.js';
import { mountDatePicker } from './datePickerMount.js';
import { hasBound } from './rangeTimestamp.js';

type PickerInstance = ReturnType<typeof mountDatePicker>['picker'];
type SelectedHandler = ((timestamp: number | null) => void) | undefined;

const syncDate = (picker: PickerInstance | null, value?: number) => {
  if (!picker) {
    return;
  }
  if (hasBound(value)) {
    picker.setDate(new Date(value));
    return;
  }
  picker.setDate({ clear: true });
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

const usePickerRefs = (onChange: SelectedHandler, value?: number) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pickerRef = useRef<PickerInstance | null>(null);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  const syncingRef = useRef(false);
  onChangeRef.current = onChange;
  valueRef.current = value;
  return { inputRef, pickerRef, onChangeRef, valueRef, syncingRef };
};

const useDatePicker = ({
  id,
  language = 'en',
  labelToday,
  labelClear,
  dateFormat,
  value,
  onChange,
}: {
  id?: string;
  language?: string;
  labelToday: string;
  labelClear: string;
  dateFormat?: string;
  value?: number;
  onChange?: (timestamp: number | null) => void;
}) => {
  const instanceId = useRef(`dp${uniqueID()}`).current;
  const inputId = id ?? instanceId;
  const containerId = `${instanceId}-tw-container`;
  const { inputRef, pickerRef, onChangeRef, valueRef, syncingRef } = usePickerRefs(onChange, value);
  const locale = validateLocale(language);

  useEffect(() => {
    const mounted = mountDatePicker({
      input: inputRef.current,
      locale,
      labelToday,
      labelClear,
      dateFormat,
      calendarContainer: `#${containerId}`,
      onChange: timestamp => emitUnlessSyncing(syncingRef, onChangeRef.current, timestamp),
    });
    pickerRef.current = mounted.picker;
    syncingRef.current = true;
    try {
      syncDate(mounted.picker, valueRef.current);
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
    inputRef,
    pickerRef,
    onChangeRef,
    valueRef,
    syncingRef,
  ]);

  useEffect(() => {
    syncingRef.current = true;
    try {
      syncDate(pickerRef.current, value);
    } finally {
      syncingRef.current = false;
    }
  }, [value, pickerRef, syncingRef]);

  return { instanceId: inputId, containerId, inputRef, locale };
};

export { useDatePicker };
