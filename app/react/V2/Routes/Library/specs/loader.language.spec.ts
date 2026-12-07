/**
 * @jest-environment ./jestJsdomWithFetchEnvironment.cjs
 */
import { getStore } from '#shared/atomStore/index.js';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { createLibraryLoader } from '../loader.js';
import { createTestServices } from '#V2/testing/createTestServices.js';

const searchLibrary = jest.fn();

const requestArgs = (url: string) =>
  ({ request: new Request(url), params: {}, context: undefined }) as never;

const runLoader = (url: string, headers?: { 'content-language': string }) =>
  createLibraryLoader(createTestServices({ search: { searchLibrary } }))(headers)(requestArgs(url));

beforeEach(() => {
  getStore().set(localeAtom, '');
  getStore().set(settingsAtom, { defaultLibraryView: 'cards' });
  searchLibrary.mockReset();
  searchLibrary.mockResolvedValue([
    {
      rows: [{ title: 'Entity 1', sharedId: 'abc', template: 't1' }],
      totalRows: 1,
      aggregations: { templates: [], published: { published: 1, restricted: 0 }, properties: {} },
    },
  ]);
});

describe('library search language', () => {
  const en = { 'content-language': 'en' };
  const expectLanguage = (language: string, headers?: typeof en) => {
    searchLibrary.mock.calls.forEach(([, options]) => {
      expect(options).toEqual(expect.objectContaining({ language, headers }));
    });
  };
  it('requests search results in the header UI language', async () => {
    getStore().set(localeAtom, 'es');
    await runLoader('http://localhost/en/libraryv2?search=batman');
    expectLanguage('es');
  });
  it('keeps header UI language for map when content-language differs', async () => {
    getStore().set(localeAtom, 'es');
    await runLoader('http://localhost/en/libraryv2?view=map', en);
    expect(searchLibrary).toHaveBeenCalledTimes(2);
    expectLanguage('es', en);
  });
  it('uses content-language when header UI language is unset', async () => {
    await runLoader('http://localhost/en/libraryv2?search=batman', en);
    expectLanguage('en', en);
  });
});
