/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render } from '@testing-library/react';
import { DatePickerComponent } from '../DatePickerComponent.js';

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Datepicker = Object.assign(
    jest.fn().mockImplementation(() => ({
      setDate: jest.fn(),
      hide: jest.fn(),
      destroy: jest.fn(),
    })),
    { locales: {} }
  );
  return { __esModule: true, default: Datepicker };
});

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

describe('DatePickerComponent containers', () => {
  it('keeps calendar container ids CSS-safe even when the input id has dots or spaces', () => {
    const { container } = render(
      <>
        <DatePickerComponent
          id="metadata.date.0.value"
          language="en"
          labelToday="Today"
          labelClear="Clear"
        />
        <DatePickerComponent id="One Label" language="en" labelToday="Today" labelClear="Clear" />
      </>
    );

    const calendars = Array.from(container.querySelectorAll('[id$="-tw-container"]'));
    expect(calendars).toHaveLength(2);
    expect(calendars[0].id).not.toBe(calendars[1].id);
    calendars.forEach(node => {
      expect(node.id).toMatch(/^[A-Za-z][\w-]*$/);
      expect(container.querySelector(`#${node.id}`)).toBe(node);
    });
    expect(container.querySelectorAll('#tw-container')).toHaveLength(0);
  });
});
