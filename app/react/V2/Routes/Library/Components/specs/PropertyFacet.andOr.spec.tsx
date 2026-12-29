/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import type { LibraryAggregations, LibraryFacetBucket } from '#shared/types/librarySearch.js';
import type { PropertySchema } from '#shared/types/commonTypes.js';
import { PropertyFacet } from '../PropertyFacet.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  t: (_context: string, key: string) => key,
}));

const bucket = (id: string, label: string, count: number): LibraryFacetBucket => ({
  id,
  label,
  count,
});

const aggregationsFor = (name: string, buckets: LibraryFacetBucket[]): LibraryAggregations => ({
  templates: [],
  published: { published: 0, restricted: 0 },
  properties: { [name]: buckets },
});

const renderProperty = (property: PropertySchema, buckets: LibraryFacetBucket[]) =>
  render(
    <PropertyFacet
      property={property}
      templates={[{ _id: 'tpl-case', name: 'Case', properties: [property] }]}
      aggregations={aggregationsFor(property.name, buckets)}
      filters={{}}
      setFilter={() => undefined}
      locale="en"
      typeIds={['tpl-case']}
      andFilters={[]}
      onAndFiltersChange={() => undefined}
    />
  );

const showsAndOr = () => screen.queryByRole('button', { name: 'AND' }) !== null;

describe('PropertyFacet AND/OR', () => {
  const options = [bucket('a', 'Alpha', 1)];

  it('shows AND and OR for a multiselect that inherits a select', () => {
    renderProperty(
      {
        _id: 'prop-topic',
        name: 'topic',
        label: 'Topic',
        type: 'multiselect',
        inherit: { property: 'other', type: 'select' },
      },
      options
    );

    expect(showsAndOr()).toBe(true);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('hides AND and OR for a select that inherits a multiselect', () => {
    renderProperty(
      {
        _id: 'prop-topic',
        name: 'topic',
        label: 'Topic',
        type: 'select',
        inherit: { property: 'other', type: 'multiselect' },
      },
      options
    );

    expect(showsAndOr()).toBe(false);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('shows AND and OR for a relationship', () => {
    renderProperty(
      { _id: 'prop-org', name: 'org', label: 'Organization', type: 'relationship' },
      options
    );

    expect(showsAndOr()).toBe(true);
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('hides AND and OR for a new relationship', () => {
    renderProperty(
      { _id: 'prop-link', name: 'link', label: 'Link', type: 'newRelationship' },
      options
    );

    expect(showsAndOr()).toBe(false);
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('sorts a short relationship list by count, higher to lower, then label', () => {
    renderProperty({ _id: 'prop-org', name: 'org', label: 'Organization', type: 'relationship' }, [
      bucket('c', 'Cedar', 9),
      bucket('a', 'Alpha', 1),
      bucket('b', 'Beta', 4),
    ]);

    expect(
      screen.getAllByRole('checkbox').map(box => box.closest('label')?.textContent ?? '')
    ).toEqual(['Cedar9', 'Beta4', 'Alpha1']);
  });
});
