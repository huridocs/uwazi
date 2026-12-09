/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { toPickerMs } from '../dateFacetBounds.js';
import { DateFacet } from '../DateFacet.js';

jest.mock('#V2/Components/Forms/index.js', () => ({
  DateRangePicker: ({
    from,
    to,
    placeholderStart,
    placeholderEnd,
    onClear,
  }: {
    from?: number;
    to?: number;
    placeholderStart?: string;
    placeholderEnd?: string;
    onClear?: (field: 'from' | 'to') => void;
  }) => (
    <div>
      <input aria-label={placeholderStart} readOnly value={from ? String(from) : ''} />
      <input aria-label={placeholderEnd} readOnly value={to ? String(to) : ''} />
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
    render(<DateFacet title="Date" name="date" from={fromSeconds} onChange={onChange} />);

    expect(screen.getByLabelText('From')).toHaveValue(String(toPickerMs(fromSeconds)));
    expect(screen.getByLabelText('To')).toHaveValue('');
    screen.getByRole('button', { name: 'clear-from' }).click();
    expect(onChange).toHaveBeenCalledWith({ from: undefined, to: undefined });
  });
});
