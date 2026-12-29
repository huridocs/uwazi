/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TestAtomStoreProvider } from '#V2/testing/TestAtomStoreProvider.js';
import {
  localeAtom,
  settingsAtom,
  templatesAtom,
  translationsAtom,
  userAtom,
} from '#V2/atoms/index.js';
import { templates, translations } from '#app/stories/fixtures/referencesFixtures.js';
import type { LibraryAggregations } from '#shared/types/librarySearch.js';
import type { ClientSettings, Template } from '#app/apiResponseTypes.js';
import { LibraryFilters } from '../LibraryFilters.js';

const typeGroupSettings: ClientSettings = {
  filters: [
    { id: 'template-medida', name: 'Medida Provisional' },
    {
      id: 'group-docs',
      name: 'Documentos',
      items: [{ id: 'template1', name: 'Documents' }],
    },
  ],
};

const filterTemplates = [
  {
    ...templates[0],
    properties: [
      {
        _id: 'p-country',
        name: 'country',
        label: 'Country',
        type: 'select',
        filter: true,
        defaultfilter: true,
      },
      {
        _id: 'p-tags',
        name: 'descriptores',
        label: 'Descriptores',
        type: 'multiselect',
        filter: true,
        defaultfilter: true,
      },
      {
        _id: 'p-causa',
        name: 'causa',
        label: 'Causa',
        type: 'nested',
        filter: true,
        nestedProperties: ['numero', 'fecha'],
      },
      {
        _id: 'p-hidden',
        name: 'not_a_filter',
        label: 'Not a filter',
        type: 'select',
        filter: false,
      },
    ],
  },
] as Template[];

const aggregations: LibraryAggregations = {
  templates: [{ id: 'template1', count: 2 }],
  published: { published: 2, restricted: 1 },
  properties: {
    country: [
      {
        id: 'any',
        label: 'Any',
        count: 4,
      },
      {
        id: 'eu',
        label: 'Europe',
        count: 3,
        values: [{ id: 'ES', label: 'Spain', count: 1 }],
      },
    ],
    causa: [
      {
        id: 'numero',
        label: 'numero',
        count: 4,
        values: [{ id: '1.1', label: '1.1', count: 4 }],
      },
    ],
    not_a_filter: [{ id: 'x', label: 'Should not show', count: 9 }],
    empty_filter: [],
    descriptores: [
      { id: 'd1', label: 'Amenazas', count: 8 },
      { id: 'd4', label: 'Desaparición', count: 3 },
    ],
  },
};

const renderFilters = ({
  onChange = jest.fn(),
  onAndFiltersChange = jest.fn(),
  onPermissionFiltersChange = jest.fn(),
  onPermissionsAndChange = jest.fn(),
  chips = [],
  filterState = { type: ['template1'] },
  andFilters = [],
  permissionFilters = [],
  permissionsAnd = false,
  aggs = aggregations,
  settings = {},
  live = false,
}: {
  onChange?: (filters: Record<string, string[]>) => void;
  live?: boolean;
  onAndFiltersChange?: jest.Mock;
  onPermissionFiltersChange?: jest.Mock;
  onPermissionsAndChange?: jest.Mock;
  chips?: { key: string; label: string; onRemove: () => void }[];
  filterState?: Record<string, string[]>;
  andFilters?: string[];
  permissionFilters?: { level: 'read' | 'write'; refId: string }[];
  permissionsAnd?: boolean;
  aggs?: LibraryAggregations;
  settings?: ClientSettings;
} = {}) => {
  const View = () => {
    const [filters, setFilters] = React.useState(filterState);
    const change = (next: Record<string, string[]>) => {
      if (live) {
        setFilters(next);
      }
      onChange(next);
    };
    return (
      <TestAtomStoreProvider
        initialValues={[
          [localeAtom, 'en'],
          [templatesAtom, filterTemplates],
          [translationsAtom, translations],
          [settingsAtom, settings],
          [userAtom, { _id: 'admin1', role: 'admin', username: 'admin' }],
        ]}
      >
        <LibraryFilters
          aggregations={aggs}
          filters={live ? filters : filterState}
          andFilters={andFilters}
          permissionFilters={permissionFilters}
          permissionsAnd={permissionsAnd}
          onChange={change}
          onAndFiltersChange={onAndFiltersChange}
          onPermissionFiltersChange={onPermissionFiltersChange}
          onPermissionsAndChange={onPermissionsAndChange}
          chips={chips}
        />
      </TestAtomStoreProvider>
    );
  };
  return render(<View />);
};

const expectVisible = (labels: string[]) => {
  labels.forEach(label => expect(screen.getByText(label)).toBeInTheDocument());
};

const expectHidden = (labels: string[]) => {
  labels.forEach(label => expect(screen.queryByText(label)).not.toBeInTheDocument());
};

const countryWithAfrica: LibraryAggregations = {
  ...aggregations,
  properties: {
    ...aggregations.properties,
    country: [
      { id: 'any', label: 'Any', count: 4 },
      { id: 'eu', label: 'Europe', count: 3, values: [{ id: 'ES', label: 'Spain', count: 1 }] },
      { id: 'af', label: 'Africa', count: 1, values: [{ id: 'KE', label: 'Kenya', count: 1 }] },
    ],
  },
};

describe('LibraryFilters', () => {
  it('collapses and expands nested groups without hiding filter cards', async () => {
    const user = userEvent.setup();
    renderFilters({ settings: typeGroupSettings });

    expectVisible(['Restricted', 'Documentos', 'Documents', 'Europe', 'numero']);
    expectHidden(['Spain', '1.1']);

    await user.click(screen.getByRole('button', { name: 'Collapse all' }));
    expectVisible([
      'Restricted',
      'Status',
      'Type',
      'Country',
      'Causa',
      'Descriptores',
      'Documentos',
      'Europe',
      'numero',
    ]);
    expectHidden(['Documents', 'Spain', '1.1']);

    await user.click(screen.getByRole('button', { name: 'Expand all' }));
    expectVisible(['Restricted', 'Documents', 'Spain', '1.1']);
  });

  it('keeps an already selected group closed after collapse all', async () => {
    const user = userEvent.setup();
    renderFilters({
      live: true,
      aggs: countryWithAfrica,
      filterState: { type: ['template1'], country: ['ES'] },
    });
    expect(screen.getByText('Spain')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse all' }));
    const africaRow = screen.getByText('Africa').closest('div');
    await user.click(within(africaRow!).getByRole('button', { name: 'Expand' }));
    await user.click(screen.getByText('Kenya'));
    expect(screen.queryByText('Spain')).not.toBeInTheDocument();
    expect(screen.getByText('Kenya')).toBeInTheDocument();
  });

  it('keeps a collapsed group closed when selecting a value reorders the list', async () => {
    const user = userEvent.setup();
    renderFilters({ live: true, aggs: countryWithAfrica });

    await user.click(screen.getByRole('button', { name: 'Expand all' }));
    const europeRow = screen.getByText('Europe').closest('div');
    await user.click(within(europeRow!).getByRole('button', { name: 'Collapse' }));
    expect(screen.queryByText('Spain')).not.toBeInTheDocument();

    await user.click(screen.getByText('Kenya'));
    expect(screen.queryByText('Spain')).not.toBeInTheDocument();
    expect(screen.getByText('Kenya')).toBeInTheDocument();
  });

  it('lets a group chevron override expand/collapse all', async () => {
    const user = userEvent.setup();
    renderFilters({ settings: typeGroupSettings });

    await user.click(screen.getByRole('button', { name: 'Expand all' }));
    expectVisible(['Documents', 'Spain', '1.1']);

    const europeRow = screen.getByText('Europe').closest('div');
    await user.click(within(europeRow!).getByRole('button', { name: 'Collapse' }));
    expectVisible(['Documents', '1.1']);
    expectHidden(['Spain']);
  });

  it('lists applied filters in the active filters sheet', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const onAndFiltersChange = jest.fn();
    const onRemove = jest.fn();
    renderFilters({
      onChange,
      onAndFiltersChange,
      chips: [{ key: 'type:template1', label: 'Type: Documents', onRemove }],
    });

    expect(screen.getByText('Active filters')).toBeInTheDocument();
    expect(screen.getByText('Type: Documents')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({});
    expect(onAndFiltersChange).not.toHaveBeenCalled();
  });

  it('clears active filters from the footer', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    const onAndFiltersChange = jest.fn();
    renderFilters({ onChange, onAndFiltersChange });

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({});
    expect(onAndFiltersChange).not.toHaveBeenCalled();
  });

  it('only shows Use as filter properties that have aggregations', () => {
    renderFilters();

    expect(screen.getByText('Country')).toBeInTheDocument();
    expect(screen.getByText('Causa')).toBeInTheDocument();
    expect(screen.queryByText('Not a filter')).not.toBeInTheDocument();
    expect(screen.queryByText('Should not show')).not.toBeInTheDocument();
  });

  it('renders thesaurus groups as one filter with expandable children', async () => {
    const user = userEvent.setup();
    renderFilters();

    expect(screen.getByText('Europe')).toBeInTheDocument();
    expect(screen.queryByText('Spain')).not.toBeInTheDocument();

    const [countryExpand] = screen.getAllByRole('button', { name: 'Expand' });
    await user.click(countryExpand);
    expect(screen.getByText('Spain')).toBeInTheDocument();
    expect(document.querySelector('[aria-hidden].w-px')).toBeInTheDocument();
  });

  it('pins Any at the bottom of a subcategory filter, without a chevron', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    renderFilters({ onChange });

    expect(screen.getAllByText(/^(Europe|Spain|Any)$/).map(node => node.textContent)).toEqual([
      'Europe',
      'Any',
    ]);
    expect(screen.queryByRole('button', { name: 'Collapse' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Expand' })).toHaveLength(2);

    await user.click(screen.getAllByRole('button', { name: 'Expand' })[0]!);
    expect(screen.getAllByText(/^(Europe|Spain|Any)$/).map(node => node.textContent)).toEqual([
      'Europe',
      'Spain',
      'Any',
    ]);

    await user.click(screen.getByText('Any'));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ country: ['any'] }));
  });

  it('renders a nested property as one filter with subcategories', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    renderFilters({ onChange });

    expect(screen.getByText('Causa')).toBeInTheDocument();
    expect(screen.getByText('numero')).toBeInTheDocument();

    const expands = screen.getAllByRole('button', { name: 'Expand' });
    await user.click(expands[1]!);
    await user.click(screen.getByText('1.1'));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ 'causa.numero': ['1.1'], type: ['template1'] })
    );
  });

  it('writes AND mode for a multiselect onto onAndFiltersChange', async () => {
    const user = userEvent.setup();
    const onAndFiltersChange = jest.fn();
    renderFilters({ onAndFiltersChange });

    expect(screen.getByText('Descriptores')).toBeInTheDocument();
    const descriptores = screen.getByText('Descriptores').closest('.rounded-lg') as HTMLElement;
    await user.click(within(descriptores).getByRole('button', { name: 'AND' }));
    expect(onAndFiltersChange).toHaveBeenCalledWith(['descriptores']);
  });

  it('does not show AND/OR on a select property', () => {
    renderFilters();
    const country = screen.getByText('Country').closest('.rounded-lg') as HTMLElement;
    expect(within(country).queryByRole('button', { name: 'AND' })).not.toBeInTheDocument();
  });

  it('lists who records are shared with, for admins, as the last card', async () => {
    const user = userEvent.setup();
    const onPermissionFiltersChange = jest.fn();
    const onPermissionsAndChange = jest.fn();
    renderFilters({
      onPermissionFiltersChange,
      onPermissionsAndChange,
      aggs: {
        ...aggregations,
        permissions: {
          read: [
            { id: 'user1', label: 'afarah', count: 4, group: false },
            { id: 'group1', label: 'Litigation', count: 9, group: true },
          ],
          write: [{ id: 'group1', label: 'Litigation', count: 2, group: true }],
        },
      },
    });

    const permissions = screen.getByRole('region', { name: 'Permissions' });
    const descriptores = screen.getByText('Descriptores');
    expect(descriptores.compareDocumentPosition(permissions)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(within(permissions).getByText('Can view')).toBeInTheDocument();
    expect(within(permissions).getByText('Can edit')).toBeInTheDocument();
    expect(within(permissions).getByRole('checkbox', { name: /afarah/ })).not.toBeChecked();

    await user.click(within(permissions).getByRole('checkbox', { name: /afarah/ }));
    expect(onPermissionFiltersChange).toHaveBeenCalledWith([{ level: 'read', refId: 'user1' }]);

    await user.click(within(permissions).getByRole('button', { name: 'AND' }));
    expect(onPermissionsAndChange).toHaveBeenCalledWith(true);
  });

  it('keeps a picked member when the current results no longer count them', () => {
    renderFilters({
      permissionFilters: [{ level: 'read', refId: 'user1' }],
      aggs: {
        ...aggregations,
        permissions: {
          read: [],
          write: [],
        },
      },
    });

    const permissions = screen.getByRole('region', { name: 'Permissions' });
    expect(within(permissions).getByRole('checkbox', { name: /user1/ })).toBeChecked();
    expect(within(permissions).getByText('0')).toBeInTheDocument();
    expect(within(permissions).getByText('No options found')).toBeInTheDocument();
  });

  it('hides the permissions card from anyone who is not an admin', () => {
    render(
      <TestAtomStoreProvider
        initialValues={[
          [localeAtom, 'en'],
          [templatesAtom, filterTemplates],
          [translationsAtom, translations],
          [settingsAtom, {}],
          [userAtom, { _id: 'ed1', role: 'editor', username: 'ed' }],
        ]}
      >
        <LibraryFilters
          aggregations={{
            ...aggregations,
            permissions: {
              read: [{ id: 'user1', label: 'afarah', count: 4, group: false }],
              write: [],
            },
          }}
          filters={{ type: ['template1'] }}
          onChange={jest.fn()}
        />
      </TestAtomStoreProvider>
    );

    expect(screen.queryByRole('region', { name: 'Permissions' })).not.toBeInTheDocument();
    expect(screen.queryByText('afarah')).not.toBeInTheDocument();
  });
});
