/**
 * @jest-environment jsdom
 */
import {
  sharedDatepickerChrome,
  tagDatepickerChrome,
  weekendDayClasses,
} from '../datepickerChrome.js';

const themedScope = () => {
  const scope = document.createElement('div');
  scope.className = 'tw-content';
  scope.setAttribute('data-theme-mode', 'light');
  scope.style.setProperty('--color-theme-action-primary', 'rgb(16, 185, 129)');
  return scope;
};

const nestedHost = (scope: HTMLElement) => {
  const nested = document.createElement('div');
  nested.className = 'tw-content tw-content--chrome';
  const host = document.createElement('input');
  nested.appendChild(host);
  scope.appendChild(nested);
  document.body.appendChild(scope);
  return host;
};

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
  it('tags the picker and copies theme CSS variables past nested chrome wrappers', () => {
    const scope = themedScope();
    const host = nestedHost(scope);
    const pickerEl = document.createElement('div');
    document.body.appendChild(pickerEl);
    tagDatepickerChrome({ picker: { element: pickerEl } }, host);
    expect(pickerEl.classList.contains('tw-datepicker')).toBe(true);
    expect(pickerEl.style.getPropertyValue('--color-theme-action-primary')).toBe(
      'rgb(16, 185, 129)'
    );
    scope.remove();
    pickerEl.remove();
  });
});
