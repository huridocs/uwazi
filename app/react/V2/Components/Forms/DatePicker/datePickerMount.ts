//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { applyFlowbiteLocale } from './applyFlowbiteLocale.js';
import {
  bindWeekendDowChrome,
  sharedDatepickerChrome,
  tagDatepickerChrome,
} from './datepickerChrome.js';
import { timestampFromChange } from './timestampFromChange.js';

const mountDatePicker = ({
  input,
  locale,
  labelToday,
  labelClear,
  monthsTitle,
  dateFormat,
  onChange,
}: {
  input: HTMLInputElement | null;
  locale: string;
  labelToday: string;
  labelClear: string;
  monthsTitle: string;
  dateFormat?: string;
  onChange?: (timestamp: number | null) => void;
}) => {
  const { format, weekStart } = applyFlowbiteLocale(
    locale,
    { today: labelToday, clear: labelClear, monthsTitle },
    dateFormat
  );
  const picker = new Datepicker(input, {
    language: locale,
    locales: { [locale]: Datepicker.locales[locale] },
    ...sharedDatepickerChrome,
    ...(format && { format }),
  });
  tagDatepickerChrome(picker, input);
  const onDateChange = (event: Event) => {
    onChange?.(timestampFromChange(event));
  };
  input?.addEventListener('changeDate', onDateChange);
  const stopChrome = bindWeekendDowChrome(input, weekStart);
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
