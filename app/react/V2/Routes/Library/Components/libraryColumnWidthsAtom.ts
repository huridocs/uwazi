import { atomWithStorage, createJSONStorage } from 'jotai/utils';

const LIBRARY_COLUMN_WIDTHS_STORAGE_KEY = 'library-v2-column-widths';

type LibraryColumnWidths = Record<string, number>;

const parseWidths = (value: unknown): LibraryColumnWidths =>
  value && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, number] => typeof entry[1] === 'number' && entry[1] > 0
        )
      )
    : {};

const storage = createJSONStorage<LibraryColumnWidths>(() => {
  if (typeof window === 'undefined') {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  }
  return window.localStorage;
});

const libraryColumnWidthsAtom = atomWithStorage<LibraryColumnWidths>(
  LIBRARY_COLUMN_WIDTHS_STORAGE_KEY,
  {},
  { ...storage, getItem: (key, initialValue) => parseWidths(storage.getItem(key, initialValue)) },
  { getOnInit: true }
);

export { LIBRARY_COLUMN_WIDTHS_STORAGE_KEY, libraryColumnWidthsAtom };
