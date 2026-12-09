/**
 * @jest-environment jsdom
 */
// @ts-expect-error flowbite-datepicker has no types
import Datepicker from 'flowbite-datepicker/Datepicker';
import { mountDatePicker } from '../datePickerMount.js';

const mockPickerElement = { classList: { add: jest.fn(), contains: jest.fn(() => true) } };

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Mock = jest.fn().mockImplementation(() => ({
    picker: { element: mockPickerElement },
    setDate: jest.fn(),
    hide: jest.fn(),
    destroy: jest.fn(),
  }));
  return { __esModule: true, default: Object.assign(Mock, { locales: {} }) };
});

describe('mountDatePicker', () => {
  beforeEach(() => {
    (Datepicker as unknown as jest.Mock).mockClear();
    mockPickerElement.classList.add.mockClear();
  });

  it('uses Flowbite body container with orientation auto and tags chrome class', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);

    mountDatePicker({
      input,
      locale: 'en',
      labelToday: 'Today',
      labelClear: 'Clear',
    });

    expect(Datepicker).toHaveBeenCalledWith(
      input,
      expect.objectContaining({
        orientation: 'auto',
      })
    );
    expect((Datepicker as unknown as jest.Mock).mock.calls[0][1].container).toBeUndefined();
    expect(mockPickerElement.classList.add).toHaveBeenCalledWith('tw-datepicker');

    input.remove();
  });
});
