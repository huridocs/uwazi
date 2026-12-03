import type { ClientProperty, ClientTemplateSchema } from '#V2/shared/types.js';
import { propertyMatchingForForm } from '../propertyMatchingForForm.js';

const decisions: ClientTemplateSchema = {
  _id: 'decisions',
  name: 'Decisions',
  properties: [
    {
      _id: 'yes-and-no',
      label: 'Yes&No',
      name: 'stored_name',
      type: 'select',
      content: 'yesno',
    },
  ],
};

const cases: ClientTemplateSchema = {
  _id: 'cases',
  name: 'Cases',
  properties: [],
};

const notes: ClientProperty = {
  _id: 'notes',
  label: 'Notes',
  name: 'notes',
  type: 'markdown',
};

const people: ClientTemplateSchema = {
  _id: 'people',
  name: 'People',
  properties: [
    notes,
    {
      _id: 'status',
      label: 'Status',
      name: 'status',
      type: 'select',
      content: 'thesaurus-b',
    },
  ],
};

const candidate = (
  property: Pick<ClientProperty, 'label' | 'type'> & { content?: string }
): ClientProperty => ({
  _id: 'candidate',
  name: '',
  ...property,
});

describe('propertyMatchingForForm', () => {
  it('reports Yes/No and Yes&No on the same template as the name yes_no', () => {
    const result = propertyMatchingForForm({
      candidate: candidate({ label: 'Yes/No', type: 'select', content: 'yesno' }),
      template: decisions,
      templates: [decisions],
    });

    expect(result.name).toBe('yes_no');
    expect(result.duplicate).toEqual({
      propertyId: 'yes-and-no',
      label: 'Yes&No',
      name: 'yes_no',
      isCommonProperty: false,
    });
    expect(result.matches).toEqual([]);
  });

  it('skips an unsaved property when the edit id is its rowId', () => {
    const unsaved = {
      _id: 'decisions',
      name: 'Decisions',
      properties: [
        {
          label: 'Yes&No',
          name: '',
          type: 'select' as const,
          content: 'yesno',
          rowId: 'row-yes',
        },
      ],
    };
    const result = propertyMatchingForForm({
      candidate: candidate({ label: 'Yes&No', type: 'select', content: 'yesno' }),
      template: unsaved,
      templates: [unsaved],
      editingPropertyId: 'row-yes',
    });

    expect(result.duplicate).toBeUndefined();
  });

  it('skips the property being edited when its label derives yes_no', () => {
    const result = propertyMatchingForForm({
      candidate: candidate({ label: 'Yes/No', type: 'select', content: 'yesno' }),
      template: decisions,
      templates: [decisions],
      editingPropertyId: 'yes-and-no',
    });

    expect(result.name).toBe('yes_no');
    expect(result.duplicate).toBeUndefined();
  });

  it('reports no conflict when text and markdown share the derived name', () => {
    const result = propertyMatchingForForm({
      candidate: candidate({ label: 'Notes', type: 'text' }),
      template: cases,
      templates: [cases, people],
    });

    expect(result.name).toBe('notes');
    expect(result.duplicate).toBeUndefined();
    expect(result.matches).toEqual([
      {
        templateId: 'people',
        templateName: 'People',
        propertyId: 'notes',
        label: 'Notes',
        type: 'markdown',
        conflicts: [],
      },
    ]);
  });

  it('uses the common property name when that property has no id', () => {
    const template: ClientTemplateSchema = {
      _id: 'cases',
      name: 'Cases',
      properties: [],
      commonProperties: [{ label: 'Title', name: 'title', type: 'text', isCommonProperty: true }],
    };
    const adding = propertyMatchingForForm({
      candidate: candidate({ label: 'Title', type: 'text' }),
      template,
      templates: [template],
    });

    expect(adding.duplicate).toEqual({
      propertyId: 'title',
      label: 'Title',
      name: 'title',
      isCommonProperty: true,
    });

    const editing = propertyMatchingForForm({
      candidate: candidate({ label: 'Title', type: 'text' }),
      template,
      templates: [template],
      editingPropertyId: 'title',
    });

    expect(editing.duplicate).toBeUndefined();
  });

  it('reports a thesaurus conflict when selects share the derived name', () => {
    const result = propertyMatchingForForm({
      candidate: candidate({ label: 'Status', type: 'select', content: 'thesaurus-a' }),
      template: cases,
      templates: [cases, people],
    });

    expect(result.name).toBe('status');
    expect(result.matches).toEqual([
      {
        templateId: 'people',
        templateName: 'People',
        propertyId: 'status',
        label: 'Status',
        type: 'select',
        conflicts: ['content'],
      },
    ]);
  });
});
