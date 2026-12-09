//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { datePickerOptionsByLocale } from './datePickerLocale.js';
import { bindWeekendDowChrome, sharedDatepickerChrome } from './datepickerChrome.js';
import { timestampFromChange } from './timestampFromChange.js';
import { toFlowbiteDateFormat } from './toFlowbiteDateFormat.js';

const tagPickerChrome = (picker: { picker?: { element?: Element | null } }) => {
  picker.picker?.element?.classList.add('tw-datepicker');
};

const mountDatePicker = ({
  input,
  locale,
  labelToday,
  labelClear,
  dateFormat,
  onChange,
}: {
  input: HTMLInputElement | null;
  locale: string;
  labelToday: string;
  labelClear: string;
  dateFormat?: string;
  onChange?: (timestamp: number | null) => void;
}) => {
  const format = toFlowbiteDateFormat(dateFormat);
  const localeConfig = {
    ...datePickerOptionsByLocale(locale, labelToday, labelClear),
    ...(format && { format }),
  };
  Object.assign(Datepicker.locales, { [locale]: localeConfig });
  const picker = new Datepicker(input, {
    language: locale,
    locales: { [locale]: Datepicker.locales[locale] },
    ...sharedDatepickerChrome,
    ...(format && { format }),
  });
  tagPickerChrome(picker);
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
