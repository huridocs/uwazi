const CHEVRON_PREV =
  '<svg class="w-4 h-4 rtl:rotate-180" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 8 14"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 1 1.5 7 7 13"/></svg>';

const CHEVRON_NEXT =
  '<svg class="w-4 h-4 rtl:rotate-180" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 8 14"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m1 13 5.5-6L1 1"/></svg>';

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

const bindWeekendDowChrome = (
  element: HTMLElement | null,
  weekStart: number
): (() => void) | undefined => {
  if (!element) {
    return undefined;
  }
  const host = element as DatepickerHost;
  const refresh = () => {
    markWeekendDows(host.datepicker?.picker?.element ?? null, weekStart);
  };
  const events = ['show', 'changeView', 'changeMonth', 'changeYear'] as const;
  events.forEach(name => {
    element.addEventListener(name, refresh);
  });
  refresh();
  return () => {
    events.forEach(name => {
      element.removeEventListener(name, refresh);
    });
  };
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

const tagDatepickerChrome = (bound: { picker?: { element?: Element | null } }) => {
  bound.picker?.element?.classList.add('tw-datepicker');
};

export { bindWeekendDowChrome, sharedDatepickerChrome, tagDatepickerChrome, weekendDayClasses };
