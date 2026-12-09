import { Info } from 'luxon';
import { t } from '#app/I18N/index.js';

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

const datePickerOptionsByLocale = (language: string, labelToday: string, labelClear: string) => {
  const isRTL = ['ar', 'dv', 'ha', 'he', 'ks', 'ku', 'ps', 'fa', 'ur', 'yi'].includes(language);
  const locale = language || 'en';
  return {
    days: sundayFirst(Info.weekdays('long', { locale })),
    daysShort: sundayFirst(Info.weekdays('short', { locale })),
    daysMin: sundayFirst(Info.weekdays('narrow', { locale })),
    months: Info.months('long', { locale }),
    monthsShort: Info.months('short', { locale }),
    today: labelToday,
    monthsTitle: t('System', 'Months', null, false),
    clear: labelClear,
    weekStart: flowbiteWeekStart(locale),
    format: 'dd/mm/yyyy',
    titleFormat: titleFormat(language),
    rtl: isRTL,
  };
};

const validateLocale = (language: string) => {
  try {
    Intl.getCanonicalLocales(language);
    return language;
  } catch (_err) {
    return 'en';
  }
};

export { datePickerOptionsByLocale, validateLocale };
