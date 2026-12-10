/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import Datepicker from 'flowbite-datepicker/Datepicker';
import { mountDatePicker } from '../datePickerMount.js';

const mockPickerElement = { classList: { add: jest.fn() } };

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Mock = jest.fn().mockImplementation(() => ({
    picker: { element: mockPickerElement },
    setDate: jest.fn(),
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
  return { __esModule: true, default: Object.assign(Mock, { locales: {} }) };
});

describe('datePickerMount format', () => {
  it('lowercases luxon-style MM/DD tokens for Flowbite', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);

    mountDatePicker({
      input,
      locale: 'en',
      labelToday: 'Today',
      labelClear: 'Clear',
      monthsTitle: 'Months',
      dateFormat: 'dd/MM/yyyy',
    });

    expect(Datepicker).toHaveBeenCalledWith(
      input,
      expect.objectContaining({ format: 'dd/mm/yyyy' })
    );

    input.remove();
  });
});
