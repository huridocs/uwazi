import { DateTime } from 'luxon';

const toPickerMs = (seconds?: number): number | undefined => {
  if (seconds === undefined) {
    return undefined;
  }
  const miliseconds = seconds * 1000;
  let value = DateTime.fromMillis(miliseconds, { zone: 'utc' });
  const localOffset = DateTime.fromMillis(miliseconds).offset;
  value = value.minus({ minutes: localOffset });
  return value.toMillis();
};

const fromPickerMs = (ms: number | null, endOfDay: boolean): number | undefined => {
  if (ms === null) {
    return undefined;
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
