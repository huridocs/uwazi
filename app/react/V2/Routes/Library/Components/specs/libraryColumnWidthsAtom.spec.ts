/**
 * @jest-environment jsdom
 */
import { createElement } from 'react';
import { createStore, Provider, useAtomValue } from 'jotai';
import { cleanup, render, screen } from '@testing-library/react';
import {
  LIBRARY_COLUMN_WIDTHS_STORAGE_KEY,
  libraryColumnWidthsAtom,
} from '../libraryColumnWidthsAtom.js';

const WidthsProbe = () =>
  createElement(
    'span',
    { 'data-testid': 'widths' },
    JSON.stringify(useAtomValue(libraryColumnWidthsAtom))
  );

const readMountedWidths = () => {
  cleanup();
  render(createElement(Provider, { store: createStore() }, createElement(WidthsProbe)));
  return JSON.parse(screen.getByTestId('widths').textContent || '');
};

describe('libraryColumnWidthsAtom', () => {
  beforeEach(() => {
    window.localStorage.clear();
    cleanup();
  });

  it('persists the resized widths', () => {
    createStore().set(libraryColumnWidthsAtom, { title: 320, country: 140 });

    expect(
      JSON.parse(window.localStorage.getItem(LIBRARY_COLUMN_WIDTHS_STORAGE_KEY) || '')
    ).toEqual({ title: 320, country: 140 });
    expect(readMountedWidths()).toEqual({ title: 320, country: 140 });
  });

  it('keeps only positive numeric widths from storage', () => {
    window.localStorage.setItem(
      LIBRARY_COLUMN_WIDTHS_STORAGE_KEY,
      JSON.stringify({ title: 320, country: 'wide', date: -5, year: null })
    );
    expect(readMountedWidths()).toEqual({ title: 320 });
  });

  it('renders server defaults first and applies stored widths after hydration', async () => {
    window.localStorage.setItem(LIBRARY_COLUMN_WIDTHS_STORAGE_KEY, JSON.stringify({ title: 320 }));
    const renders: string[] = [];
    await jest.isolateModulesAsync(async () => {
      const { libraryColumnWidthsAtom: freshAtom } = await import('../libraryColumnWidthsAtom.js');
      const RenderLog = () => {
        renders.push(JSON.stringify(useAtomValue(freshAtom)));
        return null;
      };
      render(createElement(Provider, { store: createStore() }, createElement(RenderLog)));
    });
    expect([renders[0], renders[renders.length - 1]]).toEqual(['{}', '{"title":320}']);
  });

  it('starts empty when storage is invalid', () => {
    window.localStorage.setItem(LIBRARY_COLUMN_WIDTHS_STORAGE_KEY, '{not-json');
    expect(readMountedWidths()).toEqual({});
  });

  it('keeps other stored widths when writing before hydration', () => {
    window.localStorage.setItem(
      LIBRARY_COLUMN_WIDTHS_STORAGE_KEY,
      JSON.stringify({ title: 320, country: 140 })
    );
    const store = createStore();
    store.set(libraryColumnWidthsAtom, prev => ({ ...prev, title: 280 }));
    expect(
      JSON.parse(window.localStorage.getItem(LIBRARY_COLUMN_WIDTHS_STORAGE_KEY) || '')
    ).toEqual({ title: 280, country: 140 });
  });
});
