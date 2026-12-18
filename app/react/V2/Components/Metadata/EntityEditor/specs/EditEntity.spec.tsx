/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { DocumentInteractionProvider } from '#V2/Routes/Entity/Components/context/DocumentInteractionContext.js';
import { EditEntity } from '../EditEntity.js';
import {
  buildEditEntityDefaultValues,
  type EditEntityFormValues,
} from '../functions/buildEditEntityDefaultValues.js';
import type { EntityMediaUpload } from '../hooks/useEntityMediaUpload.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

jest.mock('#V2/Routes/Entity/Components/context/MetadataEditingContext.js', () => ({
  useMetadataEditing: () => ({ isEditing: true }),
}));

const mediaUpload: EntityMediaUpload = {
  entityAttachments: [],
  pendingAttachments: [],
  registerPendingAttachment: () => undefined,
  removePendingAttachment: () => undefined,
  clearPendingAttachments: () => undefined,
};

const Harness = () => {
  const form = useForm<EditEntityFormValues>({
    defaultValues: buildEditEntityDefaultValues(undefined, []),
  });

  return (
    <DocumentInteractionProvider>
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
        <EditEntity formId="edit-entity" form={form} mediaUpload={mediaUpload} />
      </FormProvider>
    </DocumentInteractionProvider>
  );
};

describe('EditEntity form shell', () => {
  it('insets the edit form and spaces its fields with the field gap', () => {
    render(<Harness />);

    const form = screen.getByTestId('entity-edit-form');
    expect(form).toHaveAttribute('data-edit-form', '');
    expect(form).toHaveClass('block', 'space-y-[var(--field-gap)]', 'px-3', 'pt-3');
  });
});
