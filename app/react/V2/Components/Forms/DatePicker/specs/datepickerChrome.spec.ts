/**
 * @jest-environment node
 */
import { weekendDayClasses } from '../datepickerChrome.js';

describe('weekendDayClasses', () => {
  it('marks Saturday and Sunday', () => {
    expect(weekendDayClasses(new Date(2021, 4, 8))).toBe('uwazi-weekend');
    expect(weekendDayClasses(new Date(2021, 4, 9))).toBe('uwazi-weekend');
    expect(weekendDayClasses(new Date(2021, 4, 11))).toBeUndefined();
  });
});
