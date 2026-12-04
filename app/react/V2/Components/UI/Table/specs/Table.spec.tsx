/**
 * @jest-environment jsdom
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Table } from '../Table.js';

type Item = { rowId: string; title: string };

const data: Item[] = [
  { rowId: '1', title: 'First' },
  { rowId: '2', title: 'Second' },
];

const columns = [{ id: 'title', header: 'Title', accessorKey: 'title' }];

const settle = async () =>
  new Promise(resolve => {
    setTimeout(resolve, 50);
  });

describe('Table selection', () => {
  beforeAll(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false);
  });

  afterAll(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  });

  const clickFirstCheckboxOnceRendered = (container: HTMLElement) => {
    const observer = new MutationObserver(() => {
      const checkbox = container.querySelector<HTMLInputElement>('tbody input');
      if (!checkbox) return;
      observer.disconnect();
      checkbox.click();
    });
    observer.observe(container, { childList: true, subtree: true });
  };

  it('keeps a selection made before the mount effects have run', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    clickFirstCheckboxOnceRendered(container);

    const root = createRoot(container);
    root.render(<Table data={data} columns={columns} enableSelections />);
    await settle();

    expect(container.querySelector<HTMLInputElement>('tbody input')?.checked).toBe(true);
    root.unmount();
    container.remove();
  });
});
