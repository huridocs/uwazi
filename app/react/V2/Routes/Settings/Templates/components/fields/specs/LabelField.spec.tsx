/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import type { ClientProperty, ClientTemplateSchema } from '#V2/shared/types.js';
import type { PropertyRow } from '../../../types.js';
import { propertyMatchingForForm } from '../../../propertyMatchingForForm.js';
import { LabelField } from '../LabelField.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

const selectProperty = (id: string, label: string): ClientProperty => ({
  _id: id,
  label,
  name: 'yes_no',
  type: 'select',
  content: 'thesaurus-a',
});

const templateWith = (property: ClientProperty): ClientTemplateSchema => ({
  _id: 'decisions',
  name: 'Decisions',
  properties: [property],
});

const yesNo = templateWith(selectProperty('yes-no', 'Yes/No'));
const yesAndNo = templateWith(selectProperty('yes-and-no', 'Yes&No'));

const cases: ClientTemplateSchema = {
  _id: 'cases',
  name: 'Cases',
  properties: [],
};

const people: ClientTemplateSchema = {
  _id: 'people',
  name: 'People',
  properties: [
    {
      _id: 'notes',
      label: 'Notes',
      name: 'notes',
      type: 'markdown',
    },
  ],
};

const Form = ({
  template,
  templates,
  label,
  type,
  content,
  propertyToEdit,
  onSubmit,
}: {
  template: ClientTemplateSchema;
  templates: ClientTemplateSchema[];
  label: string;
  type: ClientProperty['type'];
  content?: string;
  propertyToEdit?: PropertyRow;
  onSubmit: () => void;
}) => {
  const form = useForm<ClientProperty>({
    defaultValues: { label, name: '', type, content },
  });
  const labelValue = form.watch('label');
  const { duplicate, matches } = propertyMatchingForForm({
    candidate: {
      _id: propertyToEdit?._id ?? 'candidate',
      label: labelValue,
      name: '',
      type,
      content,
    },
    template,
    templates,
    editingPropertyId: propertyToEdit?._id,
  });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <LabelField
        register={form.register}
        errors={form.formState.errors}
        duplicate={duplicate}
        conflicts={matches.flatMap(match => match.conflicts)}
        type={type}
        propertyToEdit={propertyToEdit}
      />
      <button type="submit">Add property</button>
    </form>
  );
};

describe('LabelField', () => {
  it.each([
    ['Yes&No', yesNo],
    ['Yes/No', yesAndNo],
    ['Yes/No', yesNo],
  ])(
    'shows a label like this already exists when %s is already represented on the template',
    (label, template) => {
      const onSubmit = jest.fn();
      render(
        <Form
          template={template}
          templates={[template]}
          label={label}
          type="select"
          content="thesaurus-a"
          onSubmit={onSubmit}
        />
      );

      expect(
        screen.getByText('A label like this already exists in this template')
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    }
  );

  it('submits Notes when markdown on another template shares the derived name', async () => {
    const onSubmit = jest.fn();
    render(
      <Form
        template={cases}
        templates={[cases, people]}
        label="Notes"
        type="text"
        onSubmit={onSubmit}
      />
    );

    expect(
      screen.queryByText('A label like this already exists in this template')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add property' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });

  it('submits Yes/No when that property is the one being edited', async () => {
    const onSubmit = jest.fn();
    const property = selectProperty('yes-no', 'Yes/No');
    render(
      <Form
        template={yesNo}
        templates={[yesNo]}
        label="Yes/No"
        type="select"
        content="thesaurus-a"
        propertyToEdit={{ ...property, rowId: 'yes-no' }}
        onSubmit={onSubmit}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add property' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  });
});
