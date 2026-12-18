/**
 * @jest-environment jsdom
 */
import * as translationsApi from '#V2/api/translations/index.js';
import { httpTranslationsService } from '../HttpTranslationsService.js';

jest.mock('#V2/api/translations', () => ({
  get: jest.fn(),
}));

describe('HttpTranslationsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll delegates to the translations API get', async () => {
    const rows = [{ locale: 'en', contexts: [] }];
    jest.mocked(translationsApi.get).mockResolvedValue([rows, undefined]);

    const [data, error] = await httpTranslationsService.getAll(
      { context: 'System' },
      { headers: { cookie: 'a=1' } }
    );

    expect(translationsApi.get).toHaveBeenCalledWith({ cookie: 'a=1' }, { context: 'System' });
    expect(error).toBeUndefined();
    expect(data).toEqual(rows);
  });

  it('getAll omits params when no context is provided', async () => {
    jest.mocked(translationsApi.get).mockResolvedValue([[], undefined]);

    await httpTranslationsService.getAll();

    expect(translationsApi.get).toHaveBeenCalledWith(undefined, undefined);
  });
});
