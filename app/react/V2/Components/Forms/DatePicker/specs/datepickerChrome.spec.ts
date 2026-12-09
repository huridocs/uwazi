/**
 * @jest-environment jsdom
 */
import {
  applyThemeScopeToPicker,
  sharedDatepickerChrome,
  tagDatepickerChrome,
  weekendDayClasses,
} from '../datepickerChrome.js';

describe('weekendDayClasses', () => {
  it('marks Saturday and Sunday', () => {
    expect(weekendDayClasses(new Date(2021, 4, 8))).toBe('uwazi-weekend');
    expect(weekendDayClasses(new Date(2021, 4, 9))).toBe('uwazi-weekend');
    expect(weekendDayClasses(new Date(2021, 4, 11))).toBeUndefined();
  });
});

describe('sharedDatepickerChrome', () => {
  it('keeps Clear, hides Today, and auto-orients the calendar', () => {
    expect(sharedDatepickerChrome.clearBtn).toBe(true);
    expect(sharedDatepickerChrome.todayBtn).toBe(false);
    expect(sharedDatepickerChrome.orientation).toBe('auto');
  });
});

describe('tagDatepickerChrome', () => {
  it('tags the picker and copies theme CSS variables from the host scope', () => {
    const scope = document.createElement('div');
    scope.className = 'tw-content';
    scope.style.setProperty('--color-theme-action-primary', 'rgb(16, 185, 129)');
    const host = document.createElement('input');
    scope.appendChild(host);
    document.body.appendChild(scope);

    const pickerEl = document.createElement('div');
    document.body.appendChild(pickerEl);
    tagDatepickerChrome({ picker: { element: pickerEl } }, host);

    expect(pickerEl.classList.contains('tw-datepicker')).toBe(true);
    expect(pickerEl.style.getPropertyValue('--color-theme-action-primary')).toBe(
      'rgb(16, 185, 129)'
    );

    pickerEl.style.removeProperty('--color-theme-action-primary');
    applyThemeScopeToPicker(pickerEl, host);
    expect(pickerEl.style.getPropertyValue('--color-theme-action-primary')).toBe(
      'rgb(16, 185, 129)'
    );

    scope.remove();
    pickerEl.remove();
  });
});
