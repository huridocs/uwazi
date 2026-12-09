/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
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
    const store = createStore();
    store.set(localeAtom, 'en');
    store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
    const { container } = render(
      <Provider store={store}>
        <DatePickerComponent id="metadata.date.0.value" />
        <DatePickerComponent id="One Label" />
      </Provider>
    );

    const calendars = Array.from(document.body.querySelectorAll('[id$="-tw-container"]'));
    expect(calendars).toHaveLength(2);
    expect(calendars[0].id).not.toBe(calendars[1].id);
    expect(calendars.every(node => /^[A-Za-z][\w-]*$/.test(node.id))).toBe(true);
    expect(calendars.every(node => node.parentElement === document.body)).toBe(true);
    expect(container.querySelectorAll('#tw-container')).toHaveLength(0);
  });
});
