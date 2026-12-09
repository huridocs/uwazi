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
  it('renders a unique calendar container per instance', () => {
    const { container } = render(
      <>
        <DatePickerComponent id="one" language="en" labelToday="Today" labelClear="Clear" />
        <DatePickerComponent id="two" language="en" labelToday="Today" labelClear="Clear" />
      </>
    );

    expect(container.querySelector('#dp-one-tw-container')).not.toBeNull();
    expect(container.querySelector('#dp-two-tw-container')).not.toBeNull();
    expect(container.querySelectorAll('#tw-container')).toHaveLength(0);
  });
});
