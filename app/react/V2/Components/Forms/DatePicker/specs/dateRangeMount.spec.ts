/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import DateRangePicker from 'flowbite-datepicker/DateRangePicker';
import { mountDateRange } from '../dateRangeMount.js';

const mockFromElement = { classList: { add: jest.fn(), contains: jest.fn(() => true) } };
const mockToElement = { classList: { add: jest.fn(), contains: jest.fn(() => true) } };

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
    datepickers: [
      { dates: [1_700_000_000_000], picker: { element: mockFromElement } },
      { dates: [1_700_086_400_000], picker: { element: mockToElement } },
    ],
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
  const mounted = mountDateRange({
    container: container as unknown as HTMLInputElement,
    fromEl,
    toEl,
    locale: 'en',
    labelToday: 'Today',
    labelClear: 'Clear',
    onFromDateSelected,
    onToDateSelected,
  });
  return { fromEl, toEl, container, onFromDateSelected, onToDateSelected, mounted };
};

const expectCoalescedBounds = (onFromDateSelected: jest.Mock, onToDateSelected: jest.Mock) => {
  expect(DateRangePicker).toHaveBeenCalled();
  expect(onFromDateSelected).toHaveBeenCalledTimes(1);
  expect(onToDateSelected).toHaveBeenCalledTimes(1);
  expect(onFromDateSelected).toHaveBeenCalledWith(1_700_000_000_000);
  expect(onToDateSelected).toHaveBeenCalledWith(1_700_086_400_000);
};

describe('mountDateRange', () => {
  beforeEach(() => {
    (DateRangePicker as unknown as jest.Mock).mockClear();
    mockFromElement.classList.add.mockClear();
    mockToElement.classList.add.mockClear();
  });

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

  it('uses body container defaults and tags chrome on bound pickers', () => {
    const { fromEl, toEl, container } = mountTestRange();
    expect((DateRangePicker as unknown as jest.Mock).mock.calls[0][1].container).toBeUndefined();
    expect(mockFromElement.classList.add).toHaveBeenCalledWith('tw-datepicker');
    expect(mockToElement.classList.add).toHaveBeenCalledWith('tw-datepicker');
    fromEl.remove();
    toEl.remove();
    container.remove();
  });
});
