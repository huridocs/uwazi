/**
 * @jest-environment jsdom
 */
/* eslint-disable react/jsx-props-no-spreading */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { DateRangeField } from '../DateRangeField.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

jest.mock('#V2/Components/Forms/DatePicker/DatePicker.js', () => ({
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
      <input aria-label="From" readOnly value={from === undefined ? '' : String(from)} />
      <input aria-label="To" readOnly value={to === undefined ? '' : String(to)} />
      <button type="button" onClick={() => onClear?.('from')}>
        clear-from
      </button>
    </div>
  ),
}));

type RangeValue = { from: number | null; to: number | null };
type FormValues = { range?: RangeValue };

const Harness = ({ value, disabled }: { value?: RangeValue; disabled?: boolean }) => {
  const form = useForm<FormValues>({ defaultValues: { range: value } });
  const store = createStore();
  store.set(localeAtom, 'en');
  store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });

  return (
    <Provider store={store}>
      <FormProvider {...form}>
        <DateRangeField<FormValues>
          context="System"
          label="Dates"
          field="range"
          disabled={disabled}
        />
        <output data-testid="form-value">{JSON.stringify(form.watch('range') ?? null)}</output>
      </FormProvider>
    </Provider>
  );
};

describe('DateRangeField', () => {
  it('renders shared range picker with picker ms', () => {
    render(<Harness value={{ from: 943920000, to: null }} />);

    expect(screen.getByLabelText('From')).toHaveValue(String(toPickerMs(943920000)));
    expect(screen.getByLabelText('To')).toHaveValue('');
  });

  it('clears a date range to empty ends', () => {
    render(<Harness value={{ from: 943920000, to: 943920000 }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByTestId('form-value')).toHaveTextContent(
      JSON.stringify({ from: null, to: null })
    );
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('clears a single bound through the picker', () => {
    render(<Harness value={{ from: 943920000, to: 1000000000 }} />);

    fireEvent.click(screen.getByRole('button', { name: 'clear-from' }));

    expect(screen.getByTestId('form-value')).toHaveTextContent(
      JSON.stringify({ from: null, to: 1000000000 })
    );
  });

  it('shows no clear control when the range is empty or disabled', () => {
    const { unmount } = render(<Harness />);

    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    unmount();

    render(<Harness value={{ from: 943920000, to: null }} disabled />);
    expect(screen.getByLabelText('From')).toHaveValue(String(toPickerMs(943920000)));
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });
});
