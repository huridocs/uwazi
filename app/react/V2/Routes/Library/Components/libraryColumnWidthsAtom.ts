import { atom } from 'jotai';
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

const readStoredWidths = (): LibraryColumnWidths => {
  if (typeof window === 'undefined') return {};
  try {
    return parseWidths(
      JSON.parse(window.localStorage.getItem(LIBRARY_COLUMN_WIDTHS_STORAGE_KEY) || 'null')
    );
  } catch {
    return {};
  }
};

const storage = createJSONStorage<LibraryColumnWidths>(() => {
  if (typeof window === 'undefined') {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  }
  return window.localStorage;
});

const storedColumnWidthsAtom = atomWithStorage<LibraryColumnWidths>(
  LIBRARY_COLUMN_WIDTHS_STORAGE_KEY,
  {},
  { ...storage, getItem: (key, initialValue) => parseWidths(storage.getItem(key, initialValue)) }
);

const libraryColumnWidthsAtom = atom(
  get => get(storedColumnWidthsAtom),
  (
    get,
    set,
    update: LibraryColumnWidths | ((prev: LibraryColumnWidths) => LibraryColumnWidths)
  ) => {
    const memory = get(storedColumnWidthsAtom);
    const prev = Object.keys(memory).length > 0 ? memory : readStoredWidths();
    set(storedColumnWidthsAtom, typeof update === 'function' ? update(prev) : update);
  }
);

export { LIBRARY_COLUMN_WIDTHS_STORAGE_KEY, libraryColumnWidthsAtom };
