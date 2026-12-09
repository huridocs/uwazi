//@ts-ignore
import DateRangePicker from 'flowbite-datepicker/DateRangePicker';
//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { applyFlowbiteLocale } from './applyFlowbiteLocale.js';
import {
  bindWeekendDowChrome,
  sharedDatepickerChrome,
  tagDatepickerChrome,
} from './datepickerChrome.js';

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
  monthsTitle,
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
  monthsTitle: string;
  dateFormat?: string;
  onFromDateSelected?: (timestamp: number | null) => void;
  onToDateSelected?: (timestamp: number | null) => void;
}) => {
  const { format, weekStart } = applyFlowbiteLocale(
    locale,
    { today: labelToday, clear: labelClear, monthsTitle },
    dateFormat
  );
  const picker = new DateRangePicker(
    container,
    rangePickerConfig({ locale, format, inputs: [fromEl, toEl] })
  );
  picker.datepickers?.forEach((bound: { picker?: { element?: Element | null } }, index: number) => {
    tagDatepickerChrome(bound, index === 0 ? fromEl : toEl);
  });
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
