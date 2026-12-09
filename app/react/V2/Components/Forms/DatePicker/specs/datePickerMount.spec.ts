/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import Datepicker from 'flowbite-datepicker/Datepicker';
import { mountDatePicker } from '../datePickerMount.js';

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Mock = jest.fn().mockImplementation(() => ({
    setDate: jest.fn(),
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
  return { __esModule: true, default: Object.assign(Mock, { locales: {} }) };
});

describe('mountDatePicker', () => {
  beforeEach(() => {
    (Datepicker as unknown as jest.Mock).mockClear();
  });

  it('uses the given calendar container selector', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);

    mountDatePicker({
      input,
      locale: 'en',
      labelToday: 'Today',
      labelClear: 'Clear',
      calendarContainer: '#dp-test-tw-container',
    });

    expect(Datepicker).toHaveBeenCalledWith(
      input,
      expect.objectContaining({
        container: '#dp-test-tw-container',
        orientation: 'auto',
      })
    );

    input.remove();
  });
});
