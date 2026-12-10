import { Info } from 'luxon';

type DatePickerLocaleLabels = {
  today: string;
  clear: string;
  monthsTitle: string;
};

type DatePickerLocaleOptions = {
  days: string[];
  daysShort: string[];
  daysMin: string[];
  months: string[];
  monthsShort: string[];
  today: string;
  monthsTitle: string;
  clear: string;
  weekStart: number;
  format: string;
  titleFormat: string;
  rtl: boolean;
};

const titleFormat = (locale: string) => {
  switch (locale) {
    case 'hu':
      return 'y. MM';
    case 'ja':
      return 'y年mm月';
    case 'ko':
      return 'y년mm월';
    case 'zh-CN':
      return 'y年mm月';
    default:
      return 'MM y';
  }
};

const sundayFirst = (mondayFirst: string[]) => [mondayFirst[6], ...mondayFirst.slice(0, 6)];

const flowbiteWeekStart = (locale: string) => Info.getStartOfWeek({ locale }) % 7;

const datePickerOptionsByLocale = (
  language: string,
  labels: DatePickerLocaleLabels
): DatePickerLocaleOptions => {
  const locale = language || 'en';
  const isRTL = ['ar', 'dv', 'ha', 'he', 'ks', 'ku', 'ps', 'fa', 'ur', 'yi'].includes(locale);
  return {
    days: sundayFirst(Info.weekdays('long', { locale })),
    daysShort: sundayFirst(Info.weekdays('short', { locale })),
    daysMin: sundayFirst(Info.weekdays('narrow', { locale })),
    months: Info.months('long', { locale }),
    monthsShort: Info.months('short', { locale }),
    today: labels.today,
    monthsTitle: labels.monthsTitle,
    clear: labels.clear,
    weekStart: flowbiteWeekStart(locale),
    format: 'dd/mm/yyyy',
    titleFormat: titleFormat(locale),
    rtl: isRTL,
  };
};

const validateLocale = (language: string) => {
  try {
    Intl.getCanonicalLocales(language);
    return language;
  } catch (err) {
    if (err instanceof RangeError) {
      return 'en';
    }
    throw err;
  }
};

export type { DatePickerLocaleLabels, DatePickerLocaleOptions };
export { datePickerOptionsByLocale, validateLocale };
