import { useDatePickerChrome } from './useDatePickerChrome.js';

const useResolvedDatePickerChrome = (overrides?: {
  language?: string;
  dateFormat?: string;
  labelToday?: string;
  labelClear?: string;
}) => {
  const chrome = useDatePickerChrome();
  return {
    language: overrides?.language ?? chrome.language,
    dateFormat: overrides?.dateFormat ?? chrome.dateFormat,
    labelToday: overrides?.labelToday ?? chrome.labelToday,
    labelClear: overrides?.labelClear ?? chrome.labelClear,
  };
};

export { useResolvedDatePickerChrome };
