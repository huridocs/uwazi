/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { DatePickerComponent } from '../DatePickerComponent.js';

const mockPickerElement = { classList: { add: jest.fn() } };

jest.mock('flowbite-datepicker/Datepicker', () => {
  const Datepicker = Object.assign(
    jest.fn().mockImplementation(() => ({
      picker: { element: mockPickerElement },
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
  it('keeps input ids unique and does not create tw-container hosts', () => {
    const store = createStore();
    store.set(localeAtom, 'en');
    store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
    const { container } = render(
      <Provider store={store}>
        <DatePickerComponent id="metadata.date.0.value" />
        <DatePickerComponent id="One Label" />
      </Provider>
    );

    expect(container.querySelector('[id="metadata.date.0.value"]')).toBeTruthy();
    expect(container.querySelector('[id="One Label"]')).toBeTruthy();
    expect(document.body.querySelectorAll('[id$="-tw-container"]')).toHaveLength(0);
    expect(container.querySelectorAll('#tw-container')).toHaveLength(0);
  });
});
