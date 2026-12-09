/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import Datepicker from 'flowbite-datepicker/Datepicker';
import { mountDatePicker } from '../datePickerMount.js';

type MockDatepicker = jest.Mock;

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Mock = jest.fn();
  return { __esModule: true, default: Object.assign(Mock, { locales: {} }) };
});

const datepickerMock = () => Datepicker as unknown as MockDatepicker;

describe('mountDatePicker', () => {
  let mockPickerElement: HTMLElement;

  beforeEach(() => {
    mockPickerElement = document.createElement('div');
    datepickerMock().mockReset();
    datepickerMock().mockImplementation(() => ({
      picker: { element: mockPickerElement },
      setDate: jest.fn(),
      hide: jest.fn(),
      destroy: jest.fn(),
    }));
  });

  it('uses Flowbite body container with orientation auto and tags chrome class', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);

    mountDatePicker({
      input,
      locale: 'en',
      labelToday: 'Today',
      labelClear: 'Clear',
      monthsTitle: 'Months',
    });

    expect(Datepicker).toHaveBeenCalledWith(
      input,
      expect.objectContaining({
        orientation: 'auto',
      })
    );
    expect(datepickerMock().mock.calls[0][1].container).toBeUndefined();
    expect(mockPickerElement.classList.contains('tw-datepicker')).toBe(true);

    input.remove();
  });
});
