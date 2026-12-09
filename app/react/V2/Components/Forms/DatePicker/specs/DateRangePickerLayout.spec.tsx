/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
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
  it('renders two bordered inputs, a range arrow, and format placeholders', async () => {
    render(
      <DateRangePickerComponent
        label="Daterange"
        language="en"
        dateFormat="dd/MM/yyyy"
        labelToday="Today"
        labelClear="Clear"
        placeholderStart="dd / mm / yyyy"
        placeholderEnd="dd / mm / yyyy"
      />
    );

    expect(screen.getByText('Daterange')).toBeInTheDocument();
    expect(screen.getByText('→')).toBeInTheDocument();
    const inputs = screen.getAllByPlaceholderText('dd / mm / yyyy');
    expect(inputs).toHaveLength(2);
    await expect(inputs[0]?.className).toMatch(/border/);
    await expect(inputs[0]?.className).toMatch(/accent-supporting/);
    await expect(inputs[1]?.className).toMatch(/border/);
    await expect(inputs[1]?.className).toMatch(/accent-supporting/);
  });
});
