/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TestAtomStoreProvider } from '#V2/testing/TestAtomStoreProvider.js';
import { localeAtom, templatesAtom, translationsAtom } from '#V2/atoms/index.js';
import {
  templates as fixtureTemplates,
  translations,
} from '#app/stories/fixtures/referencesFixtures.js';
import type { Template } from '#app/apiResponseTypes.js';
import type { LibrarySearchHit } from '#shared/types/librarySearch.js';
import { secondsToDate } from '#V2/shared/dateHelpers.js';
import { normalizeTimestamp } from '#V2/Components/Metadata/display/formatMetadataTimestamp.js';
import { TableViewer } from '../TableViewer.js';
import { libraryColumnWidthsAtom } from '../../libraryColumnWidthsAtom.js';
import {
  columnMatchKey,
  libraryTableColumns,
  type LibraryTableColumnDef,
} from '../../libraryTableColumns.js';

jest.mock('#UI/Icon/Icon.js', () => ({
  Icon: ({ icon }: { icon: string }) => <span data-testid="fa-icon">{icon}</span>,
}));

const templates = [
  {
    ...fixtureTemplates[0]!,
    properties: [
      { _id: 'p-geo', name: 'location', label: 'Location', type: 'geolocation' as const },
      { _id: 'p-media', name: 'video', label: 'Video', type: 'media' as const },
      { _id: 'p-type', name: 'type', label: 'Type', type: 'select' as const, filter: true },
    ],
  },
] as Template[];

const rows: LibrarySearchHit[] = [
  {
    _id: '1',
    sharedId: 'org-1',
    language: 'en',
    title: 'Amnesty International',
    template: 'template1',
    published: true,
    creationDate: 1704067200000,
    editDate: 1735689600000,
    metadata: {
      location: [{ value: { lat: -35.9, lon: -65 }, label: '' }],
      video: [{ value: '/api/files/hearing.mp4' }],
      type: [{ value: 'ngo', label: 'NGO' }],
    },
  },
];

const visibleColumns = libraryTableColumns(templates, ['template1']).filter(column =>
  ['title', 'template', 'creationDate', 'editDate', 'location', 'video', 'type'].includes(column.id)
);

const renderTable = (
  overrides: {
    onSelect?: (sharedId: string) => void;
    onFocusProperty?: (sharedId: string, fieldKey: string) => void;
    onSortChange?: (sort: string, order: 'asc' | 'desc') => void;
    sort?: string;
    order?: 'asc' | 'desc';
    tableDensity?: 'comfortable' | 'compact';
    rows?: LibrarySearchHit[];
    tableColumns?: LibraryTableColumnDef[];
    columnWidths?: Record<string, number>;
  } = {}
) =>
  render(
    <MemoryRouter>
      <TestAtomStoreProvider
        initialValues={[
          [localeAtom, 'en'],
          [templatesAtom, templates],
          [translationsAtom, translations],
          [libraryColumnWidthsAtom, overrides.columnWidths ?? {}],
        ]}
      >
        <TableViewer
          rows={overrides.rows ?? rows}
          totalRows={overrides.rows?.length ?? 1}
          onSelect={overrides.onSelect ?? (() => undefined)}
          onFocusProperty={overrides.onFocusProperty}
          entityBasePath="/entityv2"
          showThumbnail
          showMetadata
          sort={overrides.sort}
          order={overrides.order}
          onSortChange={overrides.onSortChange}
          tableColumns={overrides.tableColumns ?? visibleColumns}
          tableDensity={overrides.tableDensity ?? 'compact'}
        />
      </TestAtomStoreProvider>
    </MemoryRouter>
  );

const restricted = 'Restricted: only people it is shared with can see it';

describe('TableViewer restricted rows', () => {
  it('shows a restricted padlock after the title', () => {
    renderTable({ rows: [{ ...rows[0], published: false }] });
    expect(screen.getByText('Amnesty International').nextElementSibling).toHaveAttribute(
      'title',
      restricted
    );
  });

  it('shows no padlock on a published row', () => {
    renderTable({ rows: [{ ...rows[0], published: true }] });
    expect(screen.queryByTitle(restricted)).not.toBeInTheDocument();
  });
});

describe('TableViewer', () => {
  it('shows the entity icon beside the title', () => {
    renderTable({
      rows: [{ ...rows[0], icon: { _id: 'star', type: 'Icons', label: 'Star' } }],
    });
    expect(screen.getByTestId('fa-icon')).toHaveTextContent('star');
  });

  it('renders built-in columns and compact metadata', () => {
    renderTable();
    expect(screen.getByText('Amnesty International')).toBeInTheDocument();
    expect(screen.getByTestId('entity-type-chip')).toHaveAttribute('title', 'Documents');
    expect(
      screen.getByText(secondsToDate(normalizeTimestamp(1704067200000), 'en'))
    ).toBeInTheDocument();
    expect(
      screen.getByText(secondsToDate(normalizeTimestamp(1735689600000), 'en'))
    ).toBeInTheDocument();
    expect(screen.getByText('NGO')).toBeInTheDocument();
    expect(screen.getByText('35° 53′ 60″ S, 65° 0′ 0″ W')).toBeInTheDocument();
    expect(screen.queryByText('hearing.mp4')).not.toBeInTheDocument();
  });

  it('leaves an inherited image cell blank', () => {
    renderTable({
      rows: [
        {
          ...rows[0],
          metadata: {
            ...rows[0].metadata,
            relationshipimage: [
              {
                label: 'Parent',
                inheritedType: 'image',
                inheritedValue: [{ value: '/api/files/1792633213296onctb95tx1s.png' }],
              },
            ],
          },
        },
      ],
      tableColumns: [
        ...visibleColumns,
        {
          id: 'relationshipimage',
          label: 'Relationship image',
          type: 'relationship',
        },
      ],
    });

    expect(
      screen.queryByRole('button', { name: '1792633213296onctb95tx1s.png' })
    ).not.toBeInTheDocument();
  });

  it('opens preview from a row click and focuses a geolocation property from its link', () => {
    const onSelect = jest.fn();
    const onFocusProperty = jest.fn();
    renderTable({ onSelect, onFocusProperty });

    fireEvent.click(screen.getByText('Amnesty International'));
    expect(onSelect).toHaveBeenCalledWith('org-1', {
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
    });

    fireEvent.click(screen.getByRole('button', { name: '35° 53′ 60″ S, 65° 0′ 0″ W' }));
    expect(onFocusProperty).toHaveBeenCalledWith('org-1', 'location');
  });

  it('does not select row text on shift-click and still selects the row', () => {
    const onSelect = jest.fn();
    renderTable({ onSelect });
    const title = screen.getByText('Amnesty International');
    expect(fireEvent.mouseDown(title, { shiftKey: true })).toBe(false);
    expect(fireEvent.mouseDown(title)).toBe(true);
    fireEvent.click(title, { shiftKey: true });
    expect(onSelect).toHaveBeenCalledWith('org-1', {
      shiftKey: true,
      ctrlKey: false,
      metaKey: false,
    });
  });

  it('uses compact row padding by default', () => {
    const { container } = renderTable();
    expect(container.querySelector('.min-h-8')).toBeTruthy();
    expect(container.querySelector('.min-h-11')).toBeFalsy();
  });

  it('sorts by creation date and edit date', () => {
    const onSortChange = jest.fn();
    renderTable({ onSortChange, sort: 'title', order: 'desc' });

    fireEvent.click(screen.getByRole('button', { name: 'Creation date' }));
    expect(onSortChange).toHaveBeenCalledWith('creationDate', 'desc');

    fireEvent.click(screen.getByRole('button', { name: 'Edit date' }));
    expect(onSortChange).toHaveBeenCalledWith('editDate', 'desc');
  });

  it('toggles the same column from ascending to descending', () => {
    const onSortChange = jest.fn();
    renderTable({ onSortChange, sort: 'creationDate', order: 'asc' });
    fireEvent.click(screen.getByRole('button', { name: 'Creation date' }));
    expect(onSortChange).toHaveBeenCalledWith('creationDate', 'desc');
  });

  it('leaves rows past the first screen as placeholders', () => {
    const originalObserver = global.IntersectionObserver;
    global.IntersectionObserver = jest.fn().mockImplementation(() => ({
      observe: () => undefined,
      unobserve: () => undefined,
      disconnect: () => undefined,
      takeRecords: () => [],
      root: null,
      rootMargin: '',
      thresholds: [],
    }));
    const manyRows = Array.from({ length: 41 }, (_, index) => ({
      ...rows[0]!,
      _id: String(index),
      sharedId: `org-${index}`,
      title: `Organization ${index}`,
    }));
    renderTable({ rows: manyRows });
    expect(screen.getByText('Organization 0')).toBeInTheDocument();
    expect(screen.queryByText('Organization 40')).not.toBeInTheDocument();
    global.IntersectionObserver = originalObserver;
  });

  it('sorts filterable select columns and leaves others unsortable', () => {
    const onSortChange = jest.fn();
    renderTable({ onSortChange, sort: 'title', order: 'desc' });

    fireEvent.click(screen.getByRole('button', { name: 'Type' }));
    expect(onSortChange).toHaveBeenCalledWith('metadata.type', 'asc');

    expect(screen.queryByRole('button', { name: 'Location' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Video' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Template' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connections' })).not.toBeInTheDocument();
  });
});

describe('TableViewer column resize', () => {
  beforeEach(() => window.localStorage.clear());

  it('offers a resize handle on every column', () => {
    renderTable();
    expect(screen.getAllByRole('separator')).toHaveLength(visibleColumns.length);
  });

  it('lays out the stored width and keeps the dragged one', () => {
    const { container } = renderTable({ columnWidths: { title: 300 } });
    const firstTrack = () =>
      container.querySelector<HTMLElement>('.sticky')?.style.gridTemplateColumns.split(' ')[0];
    expect(firstTrack()).toBe('300px');

    fireEvent.mouseDown(screen.getAllByRole('separator')[0], { clientX: 0 });
    fireEvent.mouseMove(document, { clientX: 40 });
    fireEvent.mouseUp(document, { clientX: 40 });

    expect(firstTrack()).toBe('340px');
  });

  it('keys property widths by template, not by property name alone', () => {
    const typeKey = visibleColumns
      .filter(column => column.id === 'type')
      .map(columnMatchKey)
      .join();
    const headerTracks = (columnWidths: Record<string, number>) =>
      renderTable({ columnWidths }).container.querySelector<HTMLElement>('.sticky')?.style
        .gridTemplateColumns;
    expect(headerTracks({ [`template1:${typeKey}`]: 321 })).toContain('321px');
    expect(headerTracks({ [typeKey]: 321 })).not.toContain('321px');
  });
});
