/**
 * @jest-environment jsdom
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { DataTable } from '../DataTable.js';

describe('DataTable density', () => {
  const columns = [
    {
      id: 'name',
      header: 'Name',
      cell: (row: { rowId: string; name: string }) => row.name,
    },
  ];
  const data = [{ rowId: '1', name: 'Row' }];

  it('uses comfortable padding by default', () => {
    const { container } = render(<DataTable columns={columns} data={data} />);
    expect(screen.getByText('Row')).toBeInTheDocument();
    expect(container.querySelector('.min-h-11')).toBeTruthy();
  });

  it('tightens vertical padding in compact density without changing type size', () => {
    const { container } = render(<DataTable columns={columns} data={data} density="compact" />);
    const row = container.querySelector('.min-h-8');
    expect(row).toBeTruthy();
    expect(row?.className).toContain('text-sm');
    expect(container.querySelector('.min-h-11')).toBeFalsy();
  });

  it('keeps the header pinned inside the table scroller', () => {
    const { container } = render(<DataTable columns={columns} data={data} stickyHeader />);
    const header = container.querySelector('.sticky.top-0');
    expect(header?.textContent).toContain('Name');
    expect(header?.closest('.h-full.overflow-auto')).toBeTruthy();
  });
});

const manyRows = Array.from({ length: 41 }, (_, index) => ({
  rowId: String(index),
  name: `Row ${index}`,
}));

const nameColumn = [
  {
    id: 'name',
    header: 'Name',
    cell: (row: { rowId: string; name: string }) => row.name,
  },
];

const installIdleObserver = () => {
  global.IntersectionObserver = jest.fn().mockImplementation(() => ({
    observe: () => undefined,
    unobserve: () => undefined,
    disconnect: () => undefined,
    takeRecords: () => [],
    root: null,
    rootMargin: '',
    thresholds: [],
  }));
};

describe('DataTable virtualize', () => {
  const originalObserver = global.IntersectionObserver;

  afterEach(() => {
    global.IntersectionObserver = originalObserver;
  });

  it('renders every row when virtualize is off', () => {
    installIdleObserver();
    render(<DataTable columns={nameColumn} data={manyRows} />);
    expect(screen.getByText('Row 0')).toBeInTheDocument();
    expect(screen.getByText('Row 40')).toBeInTheDocument();
  });

  it('renders the first screen and leaves the rest as placeholders', () => {
    installIdleObserver();
    render(<DataTable columns={nameColumn} data={manyRows} virtualize />);
    expect(screen.getByText('Row 0')).toBeInTheDocument();
    expect(screen.queryByText('Row 40')).not.toBeInTheDocument();
  });

  it('keeps every row mounted when reordering is enabled', () => {
    installIdleObserver();
    render(
      <DataTable
        columns={nameColumn}
        data={manyRows}
        virtualize
        reorder={{ onReorder: () => undefined }}
      />
    );
    expect(screen.getByText('Row 0')).toBeInTheDocument();
    expect(screen.getByText('Row 40')).toBeInTheDocument();
  });
});

describe('DataTable tree', () => {
  type TreeRow = { rowId: string; name: string; children?: TreeRow[] };
  const treeData: TreeRow[] = [
    { rowId: 'parent', name: 'Parent', children: [{ rowId: 'child', name: 'Child' }] },
  ];
  const treeColumns = [{ id: 'name', header: 'Name', cell: (row: TreeRow) => row.name }];
  const tree = { getSubRows: (row: TreeRow) => row.children };

  it('keeps expanded rows open when data is replaced', async () => {
    const { rerender } = render(<DataTable columns={treeColumns} data={treeData} tree={tree} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Child')).toBeInTheDocument();

    rerender(<DataTable columns={treeColumns} data={[...treeData]} tree={tree} />);
    await act(async () => Promise.resolve());

    expect(screen.getByText('Child')).toBeInTheDocument();
  });
});

type ResizePerson = { rowId: string; name: string; city: string };
const resizePeople: ResizePerson[] = [{ rowId: '1', name: 'Ana', city: 'Lima' }];
const resizePeopleColumns = [
  {
    id: 'name',
    header: 'Name',
    cell: (row: ResizePerson) => row.name,
    width: 'minmax(8rem, 1fr)',
  },
  { id: 'city', header: 'City', cell: (row: ResizePerson) => row.city, width: '6rem' },
];
const resizeGridTracks = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('.grid')).map(
    element => element.style.gridTemplateColumns
  );
const lastResizeWidths = (onChange: jest.Mock, prev: Record<string, number>) => {
  const update = onChange.mock.calls.at(-1)?.[0];
  return typeof update === 'function' ? update(prev) : update;
};

describe('DataTable column resize', () => {
  it('renders no resize handles unless enabled', () => {
    render(<DataTable columns={resizePeopleColumns} data={resizePeople} />);
    expect(screen.queryAllByRole('separator')).toHaveLength(0);
  });

  it('applies stored widths to the header and the rows', () => {
    const { container } = render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: 240 }, onChange: jest.fn() }}
      />
    );
    expect(screen.getAllByRole('separator')).toHaveLength(2);
    expect(resizeGridTracks(container)).toEqual(['240px 6rem', '240px 6rem']);
  });

  it('clamps stored widths below the minimum when laying out tracks', () => {
    const { container } = render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: 12 }, onChange: jest.fn() }}
      />
    );
    expect(resizeGridTracks(container)).toEqual(['48px 6rem', '48px 6rem']);
  });

  it('widens the scroll area by the resized widths', () => {
    const { container } = render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: 240 }, onChange: jest.fn() }}
      />
    );
    expect(container.querySelector<HTMLElement>('.w-full')?.style.minWidth).toBe(
      'calc(8.75rem + 240px)'
    );
  });

  it('reports the new width while dragging a handle', () => {
    const onChange = jest.fn();
    render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: 200 }, onChange }}
      />
    );
    fireEvent.mouseDown(screen.getAllByRole('separator')[0], { clientX: 100 });
    fireEvent.mouseMove(document, { clientX: 150 });
    fireEvent.mouseUp(document, { clientX: 150 });
    expect(lastResizeWidths(onChange, { name: 200 })).toEqual({ name: 250 });
  });

  it('clamps dragged widths to the minimum column size', () => {
    const onChange = jest.fn();
    render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: 80 }, onChange }}
      />
    );
    fireEvent.mouseDown(screen.getAllByRole('separator')[0], { clientX: 100 });
    fireEvent.mouseMove(document, { clientX: 20 });
    fireEvent.mouseUp(document, { clientX: 20 });
    expect(lastResizeWidths(onChange, { name: 80 })).toEqual({ name: 48 });
  });

  it('restores the default width on double click', () => {
    const onChange = jest.fn();
    render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: 200, city: 90 }, onChange }}
      />
    );
    fireEvent.doubleClick(screen.getAllByRole('separator')[0]);
    expect(lastResizeWidths(onChange, { name: 200, city: 90 })).toEqual({ city: 90 });
  });

  it.each([
    ['ArrowRight', 200, 216],
    ['ArrowLeft', 200, 184],
    ['ArrowLeft', 50, 48],
  ])('resizes with %s from %ipx to %ipx', (key, from, to) => {
    const onChange = jest.fn();
    render(
      <DataTable
        columns={resizePeopleColumns}
        data={resizePeople}
        columnResize={{ widths: { name: from }, onChange }}
      />
    );
    const [handle] = screen.getAllByRole('separator');
    expect(handle).toHaveAttribute('tabindex', '0');
    expect(handle).toHaveAttribute('aria-valuenow', String(from));
    fireEvent.keyDown(handle, { key });
    expect(lastResizeWidths(onChange, { name: from })).toEqual({ name: to });
  });
});
