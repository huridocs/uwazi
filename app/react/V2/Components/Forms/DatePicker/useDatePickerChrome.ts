import { useAtomValue } from 'jotai';
import { t } from '#app/I18N/index.js';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';

const useDatePickerChrome = () => {
  const language = useAtomValue(localeAtom) || 'en';
  const dateFormat = useAtomValue(settingsAtom).dateFormat || 'dd/MM/yyyy';
  return {
    language,
    dateFormat,
    labelToday: t('System', 'Today', null, false),
    labelClear: t('System', 'Clear', null, false),
  };
};

export { useDatePickerChrome };
