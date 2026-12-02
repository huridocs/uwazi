/** @jest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RelationshipsSearchBar } from '../RelationshipsSearchBar.js';

jest.mock('#app/I18N/index.js', () => ({
  t: (_context: string, key: string, fallback?: string | null) => fallback ?? key,
  Translate: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

jest.mock('#V2/Routes/Entity/Components/context/index.js', () => ({
  useRelationshipsPanelFacetFilters: () => ({ activeFilterCount: 0 }),
  useRelationshipsPanelSearch: () => ({ search: '', setSearch: jest.fn() }),
  useRelationshipsPanelUi: () => ({ setFiltersDrawerOpen: jest.fn() }),
}));

jest.mock('#V2/Components/UI/FilterDrawerButton.js', () => ({
  FilterDrawerButton: () => null,
}));

jest.mock(
  '#V2/Routes/Entity/Components/relationships/filters/RelationshipsActiveFilterChips.js',
  () => ({
    RelationshipsActiveFilterChips: () => null,
  })
);

jest.mock(
  '#V2/Routes/Entity/Components/relationships/controls/RelationshipsDisplayMenu.js',
  () => ({
    RelationshipsDisplayMenu: () => null,
  })
);

jest.mock(
  '#V2/Routes/Entity/Components/relationships/controls/RelationshipsViewControl.js',
  () => ({
    RelationshipsViewControl: () => null,
  })
);

describe('RelationshipsSearchBar tips', () => {
  it('shows where the star sits and match verbatim', async () => {
    const user = userEvent.setup();
    render(<RelationshipsSearchBar />);
    await user.click(screen.getByRole('button', { name: 'Search tips' }));
    expect(screen.getByText('words that start with these letters')).toBeInTheDocument();
    expect(
      screen.getByText('words that end with these letters, such as England and Finland')
    ).toBeInTheDocument();
    expect(screen.getByText('match verbatim')).toBeInTheDocument();
  });
});
