//@ts-ignore
import DateRangePicker from 'flowbite-datepicker/DateRangePicker';
//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { datePickerOptionsByLocale } from './DatePickerComponent.js';
import { bindWeekendDowChrome, sharedDatepickerChrome } from './datepickerChrome.js';

const applyFlowbiteLocale = (
  locale: string,
  labels: { today: string; clear: string },
  dateFormat?: string
) => {
  const format = dateFormat?.replace(/YYYY/g, 'yyyy').replace(/DD/g, 'dd').toLowerCase();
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
  calendarContainer,
}: {
  locale: string;
  format: string | undefined;
  inputs: Array<HTMLInputElement | null>;
  calendarContainer: string;
}) => ({
  inputs,
  container: calendarContainer,
  language: locale,
  locales: { [locale]: Datepicker.locales[locale] },
  ...sharedDatepickerChrome,
  allowOneSidedRange: true,
  ...(format && { format }),
});

const timestampFromChange = (event: Event): number | null => {
  if (!(event instanceof CustomEvent)) return null;
  const { detail } = event;
  if (typeof detail !== 'object' || detail === null || !('date' in detail)) return null;
  const { date } = detail;
  return date instanceof Date ? date.getTime() : null;
};

const listenForDate = (
  element: HTMLInputElement | null,
  onSelected?: (timestamp: number | null) => void
) => {
  const handler = (event: Event) => {
    onSelected?.(timestampFromChange(event));
  };
  element?.addEventListener('changeDate', handler);
  return () => {
    element?.removeEventListener('changeDate', handler);
  };
};

const mountDateRange = ({
  container,
  calendarContainer = '#tw-container',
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
  calendarContainer?: string;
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
    rangePickerConfig({ locale, format, inputs: [fromEl, toEl], calendarContainer })
  );
  const stopFrom = listenForDate(fromEl, onFromDateSelected);
  const stopTo = listenForDate(toEl, onToDateSelected);
  const stopFromChrome = bindWeekendDowChrome(fromEl, weekStart);
  const stopToChrome = bindWeekendDowChrome(toEl, weekStart);
  return {
    picker,
    stop() {
      stopFrom();
      stopTo();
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
