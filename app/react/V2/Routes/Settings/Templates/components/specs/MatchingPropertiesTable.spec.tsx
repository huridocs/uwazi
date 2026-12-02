/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { templatesAtom, thesauriAtom } from '#V2/atoms/index.js';
import type { ClientTemplateSchema } from '#V2/shared/types.js';
import type { ClientThesaurus } from '#app/apiResponseTypes.js';
import { MatchingPropertiesTable } from '../MatchingPropertiesTable.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

const thesaurus = (id: string, name: string): ClientThesaurus => ({
  _id: id,
  name,
  values: [],
});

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
      _id: 'yes-and-no',
      label: 'Yes&No',
      name: 'yes_no',
      type: 'select',
      content: 'thesaurus-b',
    },
    {
      _id: 'notes',
      label: 'Notes',
      name: 'notes',
      type: 'markdown',
    },
  ],
};

const renderTable = (label: string, type: 'select' | 'text', content?: string) => {
  const store = createStore();
  store.set(templatesAtom, [cases, people]);
  store.set(thesauriAtom, [
    thesaurus('thesaurus-a', 'Thesaurus A'),
    thesaurus('thesaurus-b', 'Thesaurus B'),
  ]);

  render(
    <Provider store={store}>
      <MatchingPropertiesTable template={cases} label={label} type={type} content={content} />
    </Provider>
  );
};

describe('MatchingPropertiesTable', () => {
  it('shows People when Yes/No matches Yes&No on that template', () => {
    renderTable('Yes/No', 'select', 'thesaurus-a');

    expect(screen.getByRole('heading', { name: 'same property name' })).toBeInTheDocument();
    expect(screen.getByText('People')).toBeInTheDocument();
  });

  it('marks the thesaurus when the shared name uses another thesaurus', () => {
    renderTable('Yes/No', 'select', 'thesaurus-a');

    expect(screen.getByText('Thesaurus B')).toHaveClass('text-error-600');
  });

  it('shows markdown beside text without a type conflict', () => {
    renderTable('Notes', 'text');

    expect(screen.getByText('property markdown').closest('span')).not.toHaveClass('text-error-600');
  });
});
