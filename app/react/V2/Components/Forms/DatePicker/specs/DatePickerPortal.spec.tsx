/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { DatePickerComponent } from '../DatePickerComponent.js';
import { DateRangePickerComponent } from '../DateRangePickerComponent.js';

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

jest.mock('flowbite-datepicker/DateRangePicker', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    datepickers: [{ dates: [] }, { dates: [] }],
    setDates: jest.fn(),
    hide: jest.fn(),
    destroy: jest.fn(),
  })),
}));

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

const renderWithChrome = (ui: React.ReactElement) => {
  const store = createStore();
  store.set(localeAtom, 'en');
  store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
  return render(<Provider store={store}>{ui}</Provider>);
};

describe('DatePicker calendar portal', () => {
  it('mounts single and range calendar hosts on document.body', () => {
    const { container, unmount } = renderWithChrome(
      <>
        <DatePickerComponent id="metadata.date.0.value" />
        <DateRangePickerComponent id="metadata.period.0.value" label="Period" />
      </>
    );

    const portals = Array.from(document.body.querySelectorAll('[id$="-tw-container"]'));
    expect(portals).toHaveLength(2);
    expect(portals.every(node => node.parentElement === document.body)).toBe(true);
    expect(container.querySelectorAll('[id$="-tw-container"]')).toHaveLength(0);
    expect(portals.every(node => node.className.includes('tw-datepicker-portal'))).toBe(true);
    expect(
      portals.every(node => {
        const { position, top, right, bottom, left, pointerEvents } = getComputedStyle(node);
        return (
          position === 'fixed' &&
          top === '0px' &&
          right === '0px' &&
          bottom === '0px' &&
          left === '0px' &&
          pointerEvents === 'none'
        );
      })
    ).toBe(true);

    unmount();
    expect(document.body.querySelectorAll('[id$="-tw-container"]')).toHaveLength(0);
  });
});
