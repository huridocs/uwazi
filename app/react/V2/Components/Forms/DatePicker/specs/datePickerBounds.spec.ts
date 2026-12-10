import { DateTime } from 'luxon';
import { fromPickerMs, toPickerMs } from '../datePickerBounds.js';

describe('datePickerBounds', () => {
  it('round-trips a from bound as V1 floating UTC seconds', () => {
    const seconds = Math.floor(DateTime.utc(2020, 1, 15).toSeconds());
    const pickerMs = toPickerMs(seconds);
    expect(pickerMs).toBeDefined();
    expect(fromPickerMs(pickerMs!, false)).toBe(seconds);
  });

  it('stores to as end of UTC day like V1 DateRange', () => {
    const localMidnight = DateTime.local(2020, 1, 15, 0, 0, 0).toMillis();
    const seconds = fromPickerMs(localMidnight, true);
    expect(seconds).toBeDefined();
    const utc = DateTime.fromSeconds(seconds!, { zone: 'utc' });
    expect(utc.hour).toBe(23);
    expect(utc.minute).toBe(59);
  });

  it('clears null picker values and null seconds', () => {
    expect(fromPickerMs(null, false)).toBeNull();
    expect(toPickerMs(undefined)).toBeUndefined();
    expect(toPickerMs(null)).toBeUndefined();
  });
});
