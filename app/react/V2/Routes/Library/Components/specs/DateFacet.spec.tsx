/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { DateFacet } from '../DateFacet.js';

jest.mock('#V2/Components/Forms/index.js', () => ({
  DateRangePicker: ({
    from,
    to,
    onClear,
  }: {
    from?: number;
    to?: number;
    onClear?: (field: 'from' | 'to') => void;
  }) => (
    <div>
      <input aria-label="From" readOnly value={from ? String(from) : ''} />
      <input aria-label="To" readOnly value={to ? String(to) : ''} />
      <button type="button" onClick={() => onClear?.('from')}>
        clear-from
      </button>
    </div>
  ),
}));

describe('DateFacet', () => {
  it('renders Flowbite range inputs with clear and passes picker ms', () => {
    const onChange = jest.fn();
    const fromSeconds = Math.floor(Date.UTC(2020, 0, 1) / 1000);
    const store = createStore();
    store.set(localeAtom, 'en');
    store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
    render(
      <Provider store={store}>
        <DateFacet title="Date" name="date" from={fromSeconds} onChange={onChange} />
      </Provider>
    );

    expect(screen.getByLabelText('From')).toHaveValue(String(toPickerMs(fromSeconds)));
    expect(screen.getByLabelText('To')).toHaveValue('');
    screen.getByRole('button', { name: 'clear-from' }).click();
    expect(onChange).toHaveBeenCalledWith({ from: undefined, to: undefined });
  });
});
