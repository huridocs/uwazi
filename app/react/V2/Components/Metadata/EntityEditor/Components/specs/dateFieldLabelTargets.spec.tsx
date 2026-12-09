/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { DateRangeField } from '../DateRangeField.js';
import { MultidateField } from '../MultidateField.js';
import { MultiDateRangeField } from '../MultiDateRangeField.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

jest.mock('#V2/Components/Forms/DatePicker/DatePicker.js', () => ({
  DatePicker: ({ id }: { id?: string }) => <input id={id} readOnly aria-label={id} />,
  DateRangePicker: ({ id }: { id?: string }) => (
    <div>
      <input id={`${id}-from`} readOnly aria-label={`${id}-from`} />
      <input id={`${id}-to`} readOnly aria-label={`${id}-to`} />
    </div>
  ),
}));

type FormValues = {
  period: { from: number | null; to: number | null };
  dates: Array<{ value: number | null }>;
  periods: Array<{ value: { from: number | null; to: number | null } }>;
};

const Harness = () => {
  const form = useForm<FormValues>({
    defaultValues: {
      period: { from: null, to: null },
      dates: [{ value: null }],
      periods: [{ value: { from: null, to: null } }],
    },
  });
  const store = createStore();
  store.set(localeAtom, 'en');
  store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
  return (
    <Provider store={store}>
      {/* eslint-disable-next-line react/jsx-props-no-spreading */}
      <FormProvider {...form}>
        <DateRangeField<FormValues> context="T" label="Period" field="period" />
        <MultidateField<FormValues> context="T" label="Dates" field="dates" />
        <MultiDateRangeField<FormValues> context="T" label="Periods" field="periods" />
      </FormProvider>
    </Provider>
  );
};

describe('date field label targets', () => {
  it('points each label htmlFor at the first real input id', () => {
    render(<Harness />);

    expect(screen.getByText('Period').closest('label')).toHaveAttribute('for', 'period-from');
    expect(screen.getByText('Dates').closest('label')).toHaveAttribute('for', 'dates.0');
    expect(screen.getByText('Periods').closest('label')).toHaveAttribute('for', 'periods.0-from');
    expect(document.getElementById('period-from')).toBeTruthy();
    expect(document.getElementById('dates.0')).toBeTruthy();
    expect(document.getElementById('periods.0-from')).toBeTruthy();
  });
});
