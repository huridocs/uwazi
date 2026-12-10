//@ts-ignore
import Datepicker from 'flowbite-datepicker/Datepicker';
import { datePickerOptionsByLocale, type DatePickerLocaleLabels } from './datePickerLocale.js';
import { toFlowbiteDateFormat } from './toFlowbiteDateFormat.js';

const applyFlowbiteLocale = (
  locale: string,
  labels: DatePickerLocaleLabels,
  dateFormat?: string
) => {
  const format = toFlowbiteDateFormat(dateFormat);
  const localeOptions = datePickerOptionsByLocale(locale, labels);
  Object.assign(Datepicker.locales, {
    [locale]: {
      ...localeOptions,
      ...(format && { format }),
    },
  });
  return { format, weekStart: localeOptions.weekStart };
};

export { applyFlowbiteLocale };
