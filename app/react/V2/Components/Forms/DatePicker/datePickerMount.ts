//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { datePickerOptionsByLocale } from './datePickerLocale.js';
import { bindWeekendDowChrome, sharedDatepickerChrome } from './datepickerChrome.js';

const timestampFromChange = (event: Event): number | null => {
  if (!(event instanceof CustomEvent)) return null;
  const { detail } = event;
  if (typeof detail !== 'object' || detail === null || !('date' in detail)) return null;
  const { date } = detail;
  return date instanceof Date ? date.getTime() : null;
};

const mountDatePicker = ({
  input,
  locale,
  labelToday,
  labelClear,
  dateFormat,
  value,
  onChange,
  calendarContainer,
}: {
  input: HTMLInputElement | null;
  locale: string;
  labelToday: string;
  labelClear: string;
  dateFormat?: string;
  value?: number;
  onChange?: (timestamp: number | null) => void;
  calendarContainer: string;
}) => {
  const format = dateFormat?.replace(/YYYY/g, 'yyyy').replace(/DD/g, 'dd').toLowerCase();
  const localeConfig = {
    ...datePickerOptionsByLocale(locale, labelToday, labelClear),
    ...(format && { format }),
  };
  Object.assign(Datepicker.locales, { [locale]: localeConfig });
  const picker = new Datepicker(input, {
    container: calendarContainer,
    language: locale,
    locales: { [locale]: Datepicker.locales[locale] },
    ...sharedDatepickerChrome,
    ...(format && { format }),
  });
  if (value) {
    picker.setDate(new Date(value));
  }
  const onDateChange = (event: Event) => {
    onChange?.(timestampFromChange(event));
  };
  input?.addEventListener('changeDate', onDateChange);
  const stopChrome = bindWeekendDowChrome(input, localeConfig.weekStart);
  return {
    picker,
    stop() {
      input?.removeEventListener('changeDate', onDateChange);
      stopChrome?.();
      if (picker?.hide instanceof Function) {
        picker.hide();
      }
      if (picker?.destroy instanceof Function) {
        picker.destroy();
      }
    },
  };
};

export { mountDatePicker };
