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

import { sharedDatepickerChrome } from '../datepickerChrome.js';

describe('sharedDatepickerChrome', () => {
  it('keeps Clear, hides Today, and auto-orients the calendar', () => {
    expect(sharedDatepickerChrome.clearBtn).toBe(true);
    expect(sharedDatepickerChrome.todayBtn).toBe(false);
    expect(sharedDatepickerChrome.orientation).toBe('auto');
  });
});
