/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import DateRangePicker from 'flowbite-datepicker/DateRangePicker';
import { mountDateRange } from '../dateRangeMount.js';

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Mock = jest.fn().mockImplementation(() => ({
    setDate: jest.fn(),
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
  return { __esModule: true, default: Object.assign(Mock, { locales: {} }) };
});

jest.mock('flowbite-datepicker/DateRangePicker', () => {
  const Mock = jest.fn().mockImplementation(() => ({
    datepickers: [{ dates: [1_700_000_000_000] }, { dates: [1_700_086_400_000] }],
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
  return { __esModule: true, default: Mock };
});

const mountTestRange = () => {
  const fromEl = document.createElement('input');
  const toEl = document.createElement('input');
  const container = document.createElement('div');
  const onFromDateSelected = jest.fn();
  const onToDateSelected = jest.fn();
  document.body.append(container, fromEl, toEl);
  mountDateRange({
    container: container as unknown as HTMLInputElement,
    calendarContainer: '#drp-test-tw-container',
    fromEl,
    toEl,
    locale: 'en',
    labelToday: 'Today',
    labelClear: 'Clear',
    onFromDateSelected,
    onToDateSelected,
  });
  return { fromEl, toEl, container, onFromDateSelected, onToDateSelected };
};

const expectCoalescedBounds = (onFromDateSelected: jest.Mock, onToDateSelected: jest.Mock) => {
  expect(DateRangePicker).toHaveBeenCalled();
  expect(onFromDateSelected).toHaveBeenCalledTimes(1);
  expect(onToDateSelected).toHaveBeenCalledTimes(1);
  expect(onFromDateSelected).toHaveBeenCalledWith(1_700_000_000_000);
  expect(onToDateSelected).toHaveBeenCalledWith(1_700_086_400_000);
};

describe('mountDateRange', () => {
  it('emits both bounds from picker state after changeDate settles', async () => {
    const { fromEl, toEl, container, onFromDateSelected, onToDateSelected } = mountTestRange();
    fromEl.dispatchEvent(new CustomEvent('changeDate'));
    toEl.dispatchEvent(new CustomEvent('changeDate'));
    await Promise.resolve();
    expectCoalescedBounds(onFromDateSelected, onToDateSelected);
    fromEl.remove();
    toEl.remove();
    container.remove();
  });
});
