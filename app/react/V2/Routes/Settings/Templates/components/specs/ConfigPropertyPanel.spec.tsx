/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { MemoryRouter } from 'react-router';
import type { ClientRelationshipType, ClientThesaurus, Template } from '#app/apiResponseTypes.js';
import { relationshipTypesAtom, templatesAtom, thesauriAtom } from '#V2/atoms/index.js';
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

const hasErrorStyle = (element: HTMLElement) =>
  document.querySelector(`label[for="${element.id}"]`)?.classList.contains('text-seal') ?? false;

const renderPanel = async (
  onSubmit: () => void = () => undefined,
  setup?: (store: ReturnType<typeof createStore>) => void
) => {
  const store = createStore();
  store.set(templatesAtom, [cases, people]);
  store.set(thesauriAtom, [
    thesaurus('thesaurus-a', 'Thesaurus A'),
    thesaurus('thesaurus-b', 'Thesaurus B'),
  ]);
  setup?.(store);

  render(
    <MemoryRouter>
      <Provider store={store}>
        <ConfigPropertyPanel
          isOpen
          onClose={() => undefined}
          onSubmit={onSubmit}
          template={cases}
        />
      </Provider>
    </MemoryRouter>
  );

  return screen.findByRole('button', { name: 'Add property' });
};

const labelInput = () => screen.getByRole('textbox', { name: /Label/ });
const addButton = () => screen.getByRole('button', { name: 'Add property' });
const matchingTable = () => screen.getByRole('table');

const hearings: Template = {
  _id: 'hearings',
  name: 'Hearings',
  properties: [{ _id: 'title', label: 'Title', name: 'title', type: 'text' }],
};

const orgs: Template = {
  _id: 'orgs',
  name: 'Orgs',
  properties: [{ _id: 'body', label: 'Body', name: 'body', type: 'markdown' }],
};

const peopleWithRelationship: Template = {
  ...people,
  properties: [
    ...(people.properties ?? []),
    {
      _id: 'related',
      label: 'Relationship',
      name: 'relationship',
      type: 'relationship',
      content: 'hearings',
      relationType: 'victim',
      inherit: { property: 'title', type: 'text' },
    },
  ],
};

const relationTypes: ClientRelationshipType[] = [
  { _id: 'victim', name: 'Victim' },
  { _id: 'perpetrator', name: 'Perpetrator' },
];

const chooseConflictingRelationship = async () => {
  fireEvent.change(screen.getByRole('combobox', { name: /Property type/ }), {
    target: { value: 'relationship' },
  });
  await waitFor(() => expect(labelInput()).toHaveValue('Relationship'));
  fireEvent.change(screen.getByRole('combobox', { name: /Relationship type/ }), {
    target: { value: 'perpetrator' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: /Entities/ }), {
    target: { value: 'orgs' },
  });
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: /Inherit property/ })).toBeInTheDocument()
  );
  fireEvent.change(screen.getByRole('combobox', { name: /Inherit property/ }), {
    target: { value: 'body' },
  });
};

const chooseSelectOnAnotherThesaurus = async () => {
  fireEvent.change(screen.getByRole('combobox', { name: /Property type/ }), {
    target: { value: 'select' },
  });
  await waitFor(() => expect(labelInput()).toHaveValue('Select'));
  fireEvent.change(labelInput(), { target: { value: 'Yes/No' } });
  fireEvent.change(screen.getByRole('combobox', { name: /Thesaurus/ }), {
    target: { value: 'thesaurus-a' },
  });
};

describe('ConfigPropertyPanel', () => {
  it('marks the other thesaurus after Add when the shared name uses a different thesaurus', async () => {
    const onSubmit = jest.fn();
    await renderPanel(onSubmit);
    await chooseSelectOnAnotherThesaurus();

    await waitFor(() => {
      expect(addButton()).toBeEnabled();
      expect(hasErrorStyle(screen.getByRole('combobox', { name: /Thesaurus/ }))).toBe(false);
    });
    expect(within(matchingTable()).getByText('Thesaurus B')).not.toHaveClass('text-error-600');
    expect(
      screen.queryByText('A property with this name uses a different thesaurus')
    ).not.toBeInTheDocument();

    fireEvent.click(addButton());

    await waitFor(() => {
      expect(within(matchingTable()).getByText('Thesaurus B')).toHaveClass('text-error-600');
      expect(hasErrorStyle(screen.getByRole('combobox', { name: /Thesaurus/ }))).toBe(true);
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('marks relationship fields after Add when the shared name conflicts', async () => {
    const onSubmit = jest.fn();
    await renderPanel(onSubmit, store => {
      store.set(templatesAtom, [cases, peopleWithRelationship, hearings, orgs]);
      store.set(relationshipTypesAtom, relationTypes);
    });
    await chooseConflictingRelationship();
    const fields = () => [
      screen.getByRole('combobox', { name: /Relationship type/ }),
      screen.getByRole('combobox', { name: /Entities/ }),
      screen.getByRole('combobox', { name: /Inherit property/ }),
    ];

    expect(fields().every(field => !hasErrorStyle(field))).toBe(true);
    fireEvent.click(addButton());
    await waitFor(() => expect(fields().every(hasErrorStyle)).toBe(true));
    expect(onSubmit).not.toHaveBeenCalled();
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

  it('keeps Save available when editing a common property that has no id', async () => {
    const store = createStore();
    const title = {
      label: 'Title',
      name: 'title',
      type: 'text' as const,
      isCommonProperty: true,
    };
    store.set(templatesAtom, [cases]);

    render(
      <MemoryRouter>
        <Provider store={store}>
          <ConfigPropertyPanel
            isOpen
            onClose={() => undefined}
            onSubmit={() => undefined}
            template={{ ...cases, commonProperties: [title] }}
            propertyToEdit={title}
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
