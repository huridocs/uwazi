/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { DateRangePickerComponent } from '../DateRangePickerComponent.js';

jest.mock('flowbite-datepicker/Datepicker', () => ({}));
jest.mock('flowbite-datepicker/DateRangePicker', () => ({}));
jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_ctx: string, key: string) => key,
}));
jest.mock('../dateRangeMount', () => ({
  mountDateRange: () => ({ picker: null, stop: jest.fn() }),
}));

describe('DateRangePickerComponent V2 layout', () => {
  it('renders two bordered inputs, a range arrow, and format placeholders', () => {
    const store = createStore();
    store.set(localeAtom, 'en');
    store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
    render(
      <Provider store={store}>
        <DateRangePickerComponent
          label="Daterange"
          language="en"
          dateFormat="dd/MM/yyyy"
          labelToday="Today"
          labelClear="Clear"
          placeholderStart="dd / mm / yyyy"
          placeholderEnd="dd / mm / yyyy"
        />
      </Provider>
    );

    const inputs = screen.getAllByPlaceholderText('dd / mm / yyyy');
    expect(screen.getByText('Daterange')).toBeInTheDocument();
    expect(screen.getByText('→')).toBeInTheDocument();
    expect(inputs).toHaveLength(2);
    expect(inputs.every(input => /border/.test(input.className))).toBe(true);
    expect(inputs.every(input => /accent-supporting/.test(input.className))).toBe(true);
  });
});
