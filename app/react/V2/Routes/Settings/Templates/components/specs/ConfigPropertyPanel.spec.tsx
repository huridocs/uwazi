/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { MemoryRouter } from 'react-router';
import type { ClientThesaurus, Template } from '#app/apiResponseTypes.js';
import { templatesAtom, thesauriAtom } from '#V2/atoms/index.js';
import { ConfigPropertyPanel } from '../ConfigPropertyPanel.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

const thesaurus = (id: string, name: string): ClientThesaurus => ({
  _id: id,
  name,
  values: [],
});

const cases: Template = {
  _id: 'cases',
  name: 'Cases',
  properties: [],
};

const people: Template = {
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

const renderPanel = async () => {
  const store = createStore();
  store.set(templatesAtom, [cases, people]);
  store.set(thesauriAtom, [
    thesaurus('thesaurus-a', 'Thesaurus A'),
    thesaurus('thesaurus-b', 'Thesaurus B'),
  ]);

  render(
    <MemoryRouter>
      <Provider store={store}>
        <ConfigPropertyPanel
          isOpen
          onClose={() => undefined}
          onSubmit={() => undefined}
          template={cases}
        />
      </Provider>
    </MemoryRouter>
  );

  return screen.findByRole('button', { name: 'Add property' });
};

const labelInput = () => screen.getByRole('textbox', { name: /Label/ });
const addButton = () => screen.getByRole('button', { name: 'Add property' });

describe('ConfigPropertyPanel', () => {
  it('keeps Add property blocked when another template has the same derived name on a different thesaurus', async () => {
    await renderPanel();

    fireEvent.change(screen.getByRole('combobox', { name: /Property type/ }), {
      target: { value: 'select' },
    });
    await waitFor(() => expect(labelInput()).toHaveValue('Select'));
    fireEvent.change(labelInput(), { target: { value: 'Yes/No' } });
    fireEvent.change(screen.getByRole('combobox', { name: /Thesaurus/ }), {
      target: { value: 'thesaurus-a' },
    });

    await waitFor(() => expect(addButton()).toBeDisabled());
    expect(
      screen.getByText('A property with this name uses a different thesaurus')
    ).toBeInTheDocument();
  });

  it('keeps Save available when reopening an unsaved property that has only a row id', async () => {
    const store = createStore();
    const unsaved = {
      label: 'Yes&No',
      name: '',
      type: 'select' as const,
      content: 'thesaurus-a',
      rowId: 'row-yes',
    };
    store.set(templatesAtom, [cases]);
    store.set(thesauriAtom, [thesaurus('thesaurus-a', 'Thesaurus A')]);

    render(
      <MemoryRouter>
        <Provider store={store}>
          <ConfigPropertyPanel
            isOpen
            onClose={() => undefined}
            onSubmit={() => undefined}
            template={{ ...cases, properties: [unsaved] }}
            propertyToEdit={unsaved}
          />
        </Provider>
      </MemoryRouter>
    );

    const save = await screen.findByRole('button', { name: 'Save' });
    expect(save).toBeEnabled();
    expect(
      screen.queryByText('A label like this already exists in this template')
    ).not.toBeInTheDocument();
  });

  it('keeps Add property available when text shares a derived name with markdown on another template', async () => {
    await renderPanel();

    fireEvent.change(labelInput(), { target: { value: 'Notes' } });

    await waitFor(() => expect(addButton()).toBeEnabled());
  });
});
