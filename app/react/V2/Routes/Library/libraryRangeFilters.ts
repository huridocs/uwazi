const NUMERIC_VALUE = /^-?\d+(\.\d+)?$/;
const MILLISECOND_TIMESTAMP = 9_999_999_999;

const isNumericFilterValue = (value: string): boolean => NUMERIC_VALUE.test(value);

const isNumericRangeSlots = (values: string[]): boolean =>
  values.length === 2 &&
  values.every(value => {
    const trimmed = value.trim();
    return trimmed === '' || isNumericFilterValue(trimmed);
  }) &&
  values.some(value => value.trim() !== '');

const hasOpenEndedNumericRangeSlots = (values: string[]): boolean => {
  if (!isNumericRangeSlots(values)) {
    return false;
  }
  const [from, to] = values.map(value => value.trim());
  return (from === '') !== (to === '');
};

const clearNumericRangeBound = (values: string[], value: string): string[] => {
  const index = values.findIndex(item => item === value);
  if (index < 0) {
    return values;
  }
  const next = [...values];
  next[index] = '';
  return next.some(item => item !== '') ? next : [];
};

const toSecondsBound = (raw: string): number | null => {
  if (raw === '') {
    return null;
  }
  const value = Number(raw);
  return Math.abs(value) > MILLISECOND_TIMESTAMP ? Math.trunc(value / 1000) : value;
};

const toRangeFilterValue = (
  fromRaw: string,
  toRaw: string
): { from: number | null; to: number | null } | undefined => {
  if (
    (fromRaw !== '' && !isNumericFilterValue(fromRaw)) ||
    (toRaw !== '' && !isNumericFilterValue(toRaw)) ||
    (fromRaw === '' && toRaw === '')
  ) {
    return undefined;
  }
  return { from: toSecondsBound(fromRaw), to: toSecondsBound(toRaw) };
};

const loneMillisecondRange = (
  value: string
): { from: number | null; to: number | null } | undefined => {
  if (!isNumericFilterValue(value)) {
    return undefined;
  }
  const amount = Number(value);
  if (Math.abs(amount) <= MILLISECOND_TIMESTAMP) {
    return undefined;
  }
  return { from: toSecondsBound(value), to: null };
};

export {
  clearNumericRangeBound,
  hasOpenEndedNumericRangeSlots,
  isNumericFilterValue,
  isNumericRangeSlots,
  loneMillisecondRange,
  toRangeFilterValue,
  toSecondsBound,
};
