/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('DateRangePickerComponent', () => {
  it('clears a bound before the picker is mounted', async () => {
    const user = userEvent.setup();
    const onClear = jest.fn();
    const store = createStore();
    store.set(localeAtom, 'en');
    store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
    render(
      <Provider store={store}>
        <DateRangePickerComponent
          label="Range"
          language="en"
          from={0}
          labelToday="Today"
          labelClear="Clear"
          onClear={onClear}
        />
      </Provider>
    );

    await user.click(screen.getAllByRole('button', { name: 'Clear' })[0]);

    expect(onClear).toHaveBeenCalledWith('from');
  });
});
