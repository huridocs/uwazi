import { useAtomValue } from 'jotai';
import { t } from '#app/I18N/index.js';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';

const useResolvedDatePickerChrome = (overrides?: {
  language?: string;
  dateFormat?: string;
  labelToday?: string;
  labelClear?: string;
}) => {
  const language = useAtomValue(localeAtom) || 'en';
  const dateFormat = useAtomValue(settingsAtom).dateFormat || 'dd/MM/yyyy';
  return {
    language: overrides?.language ?? language,
    dateFormat: overrides?.dateFormat ?? dateFormat,
    labelToday: overrides?.labelToday ?? t('System', 'Today', null, false),
    labelClear: overrides?.labelClear ?? t('System', 'Clear', null, false),
    monthsTitle: t('System', 'Months', null, false),
  };
};

export { useResolvedDatePickerChrome };
