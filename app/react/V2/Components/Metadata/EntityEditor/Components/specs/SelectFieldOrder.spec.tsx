/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import type { MultiselectListOption } from '#V2/Components/Forms/index.js';
import type { EditEntityFormValues } from '../../functions/buildEditEntityDefaultValues.js';
import { EMPTY_ICON } from '../IconField.js';
import { SelectField } from '../SelectField.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

const options: MultiselectListOption[] = [
  { label: 'Red', searchLabel: 'Red', value: 'red' },
  {
    label: 'Blues',
    searchLabel: 'Blues',
    value: 'blues',
    items: [{ label: 'Navy', searchLabel: 'Navy', value: 'navy' }],
  },
  { label: 'Green', searchLabel: 'Green', value: 'green' },
];

const FieldHarness = () => {
  const form = useForm<EditEntityFormValues>({
    defaultValues: {
      title: '',
      template: 't',
      showIcon: false,
      icon: EMPTY_ICON,
      metadata: {},
      translations: {},
      touchedTranslations: {},
    },
  });

  return (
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
      <SelectField<EditEntityFormValues>
        context="color"
        label="Color"
        field="metadata.color"
        options={options}
      />
    </FormProvider>
  );
};

describe('SelectField option order', () => {
  it('lists a thesaurus group between the surrounding leaves', () => {
    render(<FieldHarness />);

    fireEvent.click(screen.getByRole('button', { name: 'Color' }));

    expect(screen.getAllByRole('option').map(item => item.textContent)).toEqual([
      'Red',
      'Navy',
      'Green',
    ]);
  });
});
