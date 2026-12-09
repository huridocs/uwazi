import { DateTime } from 'luxon';

const toPickerMs = (seconds?: number | null): number | undefined => {
  if (seconds === undefined || seconds === null) {
    return undefined;
  }
  const miliseconds = seconds * 1000;
  let value = DateTime.fromMillis(miliseconds, { zone: 'utc' });
  const localOffset = DateTime.fromMillis(miliseconds).offset;
  value = value.minus({ minutes: localOffset });
  return value.toMillis();
};

const fromPickerMs = (ms: number | null, endOfDay: boolean): number | null => {
  if (ms === null) {
    return null;
  }
  const picked = new Date(ms);
  let value = DateTime.fromJSDate(picked, { zone: 'utc' });
  const localOffset = DateTime.fromJSDate(picked).offset;
  value = value.plus({ minutes: localOffset });
  if (endOfDay) {
    value = value.endOf('day');
  }
  return Math.floor(value.toSeconds());
};

export { fromPickerMs, toPickerMs };
