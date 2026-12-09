/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import DateRangePicker from 'flowbite-datepicker/DateRangePicker';
import { mountDateRange } from '../dateRangeMount.js';

type MockDateRange = jest.Mock;

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Mock = jest.fn().mockImplementation(() => ({
    setDate: jest.fn(),
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
  return { __esModule: true, default: Object.assign(Mock, { locales: {} }) };
});

jest.mock('flowbite-datepicker/DateRangePicker', () => {
  const Mock = jest.fn();
  return { __esModule: true, default: Mock };
});

const rangeMock = () => DateRangePicker as unknown as MockDateRange;

const stubRangePicker = (mockFromElement: HTMLElement, mockToElement: HTMLElement) => {
  rangeMock().mockImplementation(() => ({
    datepickers: [
      { dates: [1_700_000_000_000], picker: { element: mockFromElement } },
      { dates: [1_700_086_400_000], picker: { element: mockToElement } },
    ],
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
};

const createRangeDom = () => {
  const fromEl = document.createElement('input');
  const toEl = document.createElement('input');
  const container = document.createElement('div');
  const mockFromElement = document.createElement('div');
  const mockToElement = document.createElement('div');
  document.body.append(container, fromEl, toEl);
  return { fromEl, toEl, container, mockFromElement, mockToElement };
};

const mountTestRange = () => {
  const dom = createRangeDom();
  const onFromDateSelected = jest.fn();
  const onToDateSelected = jest.fn();
  stubRangePicker(dom.mockFromElement, dom.mockToElement);
  mountDateRange({
    container: dom.container as unknown as HTMLInputElement,
    fromEl: dom.fromEl,
    toEl: dom.toEl,
    locale: 'en',
    labelToday: 'Today',
    labelClear: 'Clear',
    monthsTitle: 'Months',
    onFromDateSelected,
    onToDateSelected,
  });
  return { ...dom, onFromDateSelected, onToDateSelected };
};

const removeRangeDom = ({
  fromEl,
  toEl,
  container,
}: {
  fromEl: HTMLElement;
  toEl: HTMLElement;
  container: HTMLElement;
}) => {
  fromEl.remove();
  toEl.remove();
  container.remove();
};

const expectCoalescedBounds = (onFromDateSelected: jest.Mock, onToDateSelected: jest.Mock) => {
  expect(DateRangePicker).toHaveBeenCalled();
  expect(onFromDateSelected).toHaveBeenCalledTimes(1);
  expect(onToDateSelected).toHaveBeenCalledTimes(1);
  expect(onFromDateSelected).toHaveBeenCalledWith(1_700_000_000_000);
  expect(onToDateSelected).toHaveBeenCalledWith(1_700_086_400_000);
};

const expectChromeTagged = (mockFromElement: HTMLElement, mockToElement: HTMLElement) => {
  expect(rangeMock().mock.calls[0][1].container).toBeUndefined();
  expect(mockFromElement.classList.contains('tw-datepicker')).toBe(true);
  expect(mockToElement.classList.contains('tw-datepicker')).toBe(true);
};

describe('mountDateRange', () => {
  beforeEach(() => {
    rangeMock().mockReset();
  });

  it('emits both bounds from picker state after changeDate settles', async () => {
    const mounted = mountTestRange();
    mounted.fromEl.dispatchEvent(new CustomEvent('changeDate'));
    mounted.toEl.dispatchEvent(new CustomEvent('changeDate'));
    await Promise.resolve();
    expectCoalescedBounds(mounted.onFromDateSelected, mounted.onToDateSelected);
    removeRangeDom(mounted);
  });

  it('uses body container defaults and tags chrome on bound pickers', () => {
    const mounted = mountTestRange();
    expectChromeTagged(mounted.mockFromElement, mounted.mockToElement);
    removeRangeDom(mounted);
  });
});
