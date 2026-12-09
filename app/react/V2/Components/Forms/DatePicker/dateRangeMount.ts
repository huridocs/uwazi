//@ts-ignore
import DateRangePicker from 'flowbite-datepicker/DateRangePicker';
//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { datePickerOptionsByLocale } from './datePickerLocale.js';
import { bindWeekendDowChrome, sharedDatepickerChrome } from './datepickerChrome.js';
import { toFlowbiteDateFormat } from './toFlowbiteDateFormat.js';

const applyFlowbiteLocale = (
  locale: string,
  labels: { today: string; clear: string },
  dateFormat?: string
) => {
  const format = toFlowbiteDateFormat(dateFormat);
  const localeOptions = datePickerOptionsByLocale(locale, labels.today, labels.clear);
  Object.assign(Datepicker.locales, {
    [locale]: {
      ...localeOptions,
      ...(format && { format }),
    },
  });
  return { format, weekStart: localeOptions.weekStart as number };
};

const rangePickerConfig = ({
  locale,
  format,
  inputs,
}: {
  locale: string;
  format: string | undefined;
  inputs: Array<HTMLInputElement | null>;
}) => ({
  inputs,
  language: locale,
  locales: { [locale]: Datepicker.locales[locale] },
  ...sharedDatepickerChrome,
  allowOneSidedRange: true,
  ...(format && { format }),
});

const boundTimestamp = (datepicker: { dates?: number[] } | undefined): number | null => {
  const value = datepicker?.dates?.[0];
  return typeof value === 'number' ? value : null;
};

const tagRangeChrome = (picker: {
  datepickers?: Array<{ picker?: { element?: Element | null } }>;
}) => {
  picker.datepickers?.forEach(bound => {
    bound.picker?.element?.classList.add('tw-datepicker');
  });
};

const bindCoalescedBoundEmits = ({
  picker,
  fromEl,
  toEl,
  onFromDateSelected,
  onToDateSelected,
}: {
  picker: { datepickers?: Array<{ dates?: number[] }> };
  fromEl: HTMLInputElement | null;
  toEl: HTMLInputElement | null;
  onFromDateSelected?: (timestamp: number | null) => void;
  onToDateSelected?: (timestamp: number | null) => void;
}) => {
  let stopped = false;
  let emitScheduled = false;
  const emitBoundsFromPicker = () => {
    emitScheduled = false;
    if (stopped) {
      return;
    }
    const [fromPicker, toPicker] = picker.datepickers ?? [];
    onFromDateSelected?.(boundTimestamp(fromPicker));
    onToDateSelected?.(boundTimestamp(toPicker));
  };
  const scheduleEmit = () => {
    if (stopped || emitScheduled) {
      return;
    }
    emitScheduled = true;
    queueMicrotask(emitBoundsFromPicker);
  };
  fromEl?.addEventListener('changeDate', scheduleEmit);
  toEl?.addEventListener('changeDate', scheduleEmit);
  return () => {
    stopped = true;
    fromEl?.removeEventListener('changeDate', scheduleEmit);
    toEl?.removeEventListener('changeDate', scheduleEmit);
  };
};

const mountDateRange = ({
  container,
  fromEl,
  toEl,
  locale,
  labelToday,
  labelClear,
  dateFormat,
  onFromDateSelected,
  onToDateSelected,
}: {
  container: HTMLInputElement | null;
  fromEl: HTMLInputElement | null;
  toEl: HTMLInputElement | null;
  locale: string;
  labelToday: string;
  labelClear: string;
  dateFormat?: string;
  onFromDateSelected?: (timestamp: number | null) => void;
  onToDateSelected?: (timestamp: number | null) => void;
}) => {
  const { format, weekStart } = applyFlowbiteLocale(
    locale,
    { today: labelToday, clear: labelClear },
    dateFormat
  );
  const picker = new DateRangePicker(
    container,
    rangePickerConfig({ locale, format, inputs: [fromEl, toEl] })
  );
  tagRangeChrome(picker);
  const stopEmits = bindCoalescedBoundEmits({
    picker,
    fromEl,
    toEl,
    onFromDateSelected,
    onToDateSelected,
  });
  const stopFromChrome = bindWeekendDowChrome(fromEl, weekStart);
  const stopToChrome = bindWeekendDowChrome(toEl, weekStart);
  return {
    picker,
    stop() {
      stopEmits();
      stopFromChrome?.();
      stopToChrome?.();
      if (picker?.hide instanceof Function) {
        picker.hide();
      }
      if (picker?.destroy instanceof Function) {
        picker.destroy();
      }
    },
  };
};

export { mountDateRange };
