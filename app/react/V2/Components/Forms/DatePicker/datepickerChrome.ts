import { copyThemeScopeStyle } from '#V2/theme/copyThemeScopeStyle.js';

const CHEVRON_PREV =
  '<svg class="h-3 w-3 rtl:rotate-180" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 8 14"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 1 1.5 7 7 13"/></svg>';

const CHEVRON_NEXT =
  '<svg class="h-3 w-3 rtl:rotate-180" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 8 14"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m1 13 5.5-6L1 1"/></svg>';

const weekendDayClasses = (date: Date): string | undefined => {
  const day = date.getDay();
  return day === 0 || day === 6 ? 'uwazi-weekend' : undefined;
};

const markWeekendDows = (root: ParentNode | null, weekStart: number) => {
  if (!root) {
    return;
  }
  root.querySelectorAll('.days-of-week .dow').forEach((element, index) => {
    const day = (weekStart + index) % 7;
    element.classList.toggle('uwazi-weekend', day === 0 || day === 6);
  });
};

type DatepickerHost = HTMLElement & {
  datepicker?: { picker?: { element?: ParentNode } };
};

const applyThemeScopeToPicker = (pickerEl: HTMLElement, from: HTMLElement | null) => {
  const theme = copyThemeScopeStyle(from);
  Object.entries(theme).forEach(([key, value]) => {
    if (key.startsWith('--')) {
      pickerEl.style.setProperty(key, value);
      return;
    }
    if (key === 'colorScheme') {
      pickerEl.style.colorScheme = value;
    }
  });
};

const pickerElement = (host: DatepickerHost) => {
  const element = host.datepicker?.picker?.element;
  return element instanceof HTMLElement ? element : null;
};

const VIEW_EVENTS = ['changeView', 'changeMonth', 'changeYear'] as const;

const bindShowAndViewEvents = (
  element: HTMLElement,
  onShow: () => void,
  onViewChange: () => void
) => {
  element.addEventListener('show', onShow);
  VIEW_EVENTS.forEach(name => element.addEventListener(name, onViewChange));
  return () => {
    element.removeEventListener('show', onShow);
    VIEW_EVENTS.forEach(name => element.removeEventListener(name, onViewChange));
  };
};

const bindWeekendDowChrome = (
  element: HTMLElement | null,
  weekStart: number
): (() => void) | undefined => {
  if (!element) {
    return undefined;
  }
  const host = element as DatepickerHost;
  const refreshTheme = () => {
    const picker = pickerElement(host);
    if (picker) applyThemeScopeToPicker(picker, element);
  };
  const refreshWeekend = () => markWeekendDows(pickerElement(host), weekStart);
  const stop = bindShowAndViewEvents(
    element,
    () => {
      refreshTheme();
      refreshWeekend();
    },
    refreshWeekend
  );
  refreshWeekend();
  return stop;
};

const sharedDatepickerChrome = {
  prevArrow: CHEVRON_PREV,
  nextArrow: CHEVRON_NEXT,
  clearBtn: true,
  todayBtn: false,
  todayHighlight: true,
  autohide: true,
  orientation: 'auto',
  beforeShowDay: weekendDayClasses,
};

const tagDatepickerChrome = (
  bound: { picker?: { element?: Element | null } },
  host?: HTMLElement | null
) => {
  const element = bound.picker?.element;
  if (!(element instanceof HTMLElement)) {
    return;
  }
  element.classList.add('tw-datepicker');
  applyThemeScopeToPicker(element, host ?? null);
};

export { bindWeekendDowChrome, sharedDatepickerChrome, tagDatepickerChrome, weekendDayClasses };
