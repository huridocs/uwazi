/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { createStore, Provider } from 'jotai';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { DateField } from '../DateField.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

jest.mock('#V2/Components/Forms/DatePicker/DatePicker.js', () => ({
  DatePicker: ({
    value,
    clearFieldAction,
    label,
    disabled,
  }: {
    value?: number;
    clearFieldAction?: () => void;
    label?: React.ReactNode;
    disabled?: boolean;
  }) => (
    <label>
      {label}
      <input
        aria-label="When"
        readOnly
        disabled={disabled}
        value={value === undefined ? '' : String(value)}
      />
      {clearFieldAction ? (
        <button type="button" onClick={clearFieldAction}>
          Clear
        </button>
      ) : null}
    </label>
  ),
}));

type FormValues = { when: number | null };

const Harness = ({ value, disabled }: { value: number | null; disabled?: boolean }) => {
  const form = useForm<FormValues>({ defaultValues: { when: value } });
  const store = createStore();
  store.set(localeAtom, 'en');
  store.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });

  return (
    <Provider store={store}>
      <FormProvider
        watch={form.watch}
        getValues={form.getValues}
        getErrors={form.getErrors}
        getFieldState={form.getFieldState}
        setError={form.setError}
        clearErrors={form.clearErrors}
        setValue={form.setValue}
        setValues={form.setValues}
        trigger={form.trigger}
        formState={form.formState}
        resetField={form.resetField}
        reset={form.reset}
        resetDefaultValues={form.resetDefaultValues}
        handleSubmit={form.handleSubmit}
        unregister={form.unregister}
        control={form.control}
        register={form.register}
        setFocus={form.setFocus}
        subscribe={form.subscribe}
      >
        <DateField<FormValues> context="Template" label="When" field="when" disabled={disabled} />
        <output data-testid="form-value">{String(form.watch('when'))}</output>
      </FormProvider>
    </Provider>
  );
};

describe('DateField clear', () => {
  it('clears a date to null', () => {
    render(<Harness value={943920000} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByLabelText('When')).toHaveValue('');
    expect(screen.getByTestId('form-value')).toHaveTextContent('null');
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('passes picker ms for a stored seconds value', () => {
    render(<Harness value={943920000} />);
    expect(screen.getByLabelText('When')).toHaveValue(String(toPickerMs(943920000)));
  });

  it('reserves a validation line as the last line of the field', () => {
    const { container } = render(<Harness value={null} />);
    const line = container.querySelector('[data-part="field"]')?.lastElementChild;

    expect(line).toHaveAttribute('data-field-message', '');
    expect(line).toHaveClass('min-h-4', 'text-meta', 'leading-4', 'text-seal');
  });

  it('shows no clear control when the date is empty or disabled', () => {
    const { unmount } = render(<Harness value={null} />);

    expect(screen.getByLabelText('When')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    unmount();

    render(<Harness value={943920000} disabled />);
    expect(screen.getByLabelText('When')).toHaveValue(String(toPickerMs(943920000)));
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });
});
