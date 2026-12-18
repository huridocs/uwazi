/**
 * @jest-environment jsdom
 */
import * as translationsApi from '#V2/api/translations/index.js';
import { httpTranslationsService } from '../HttpTranslationsService.js';

jest.mock('#V2/api/translations', () => ({
  get: jest.fn(),
  getV2: jest.fn(),
}));

describe('HttpTranslationsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getLegacy delegates to the translations API get', async () => {
    const rows = [{ locale: 'en', contexts: [] }];
    jest.mocked(translationsApi.get).mockResolvedValue([rows, undefined]);

    const [data, error] = await httpTranslationsService.getLegacy(
      { context: 'System' },
      { headers: { cookie: 'a=1' } }
    );

    expect(translationsApi.get).toHaveBeenCalledWith({ cookie: 'a=1' }, { context: 'System' });
    expect(error).toBeUndefined();
    expect(data).toEqual(rows);
  });

  it('getLegacy omits params when no context is provided', async () => {
    jest.mocked(translationsApi.get).mockResolvedValue([[], undefined]);

    await httpTranslationsService.getLegacy();

    expect(translationsApi.get).toHaveBeenCalledWith(undefined, undefined);
  });

  it('getEntries delegates to the translations API getV2', async () => {
    const entries = [
      {
        key: 'Search',
        value: 'Buscar',
        language: 'es' as const,
        context: { id: 'System', label: 'System', type: 'Uwazi UI' },
      },
    ];
    jest.mocked(translationsApi.getV2).mockResolvedValue([entries, undefined]);

    const [data, error] = await httpTranslationsService.getEntries({
      headers: { cookie: 'a=1' },
    });

    expect(translationsApi.getV2).toHaveBeenCalledWith({ cookie: 'a=1' });
    expect(error).toBeUndefined();
    expect(data).toEqual(entries);
  });
});
