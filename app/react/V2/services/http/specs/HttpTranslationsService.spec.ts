/**
 * @jest-environment jsdom
 */
import { FetchResponseError } from '#shared/JSONRequest.js';
import type { ClientTranslationSchema } from '#app/istore.js';
import * as translationsApi from '#V2/api/translations/index.js';
import { httpTranslationsService } from '../HttpTranslationsService.js';

jest.mock('#V2/api/translations', () => ({
  get: jest.fn(),
  post: jest.fn(),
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

  it('save posts through the V2 translations API (not api-client)', async () => {
    const payload = [{ locale: 'en', contexts: [] }];
    const saved = [{ locale: 'en', contexts: [{ id: 'System', values: {} }] }];
    jest.mocked(translationsApi.post).mockResolvedValue(saved);

    const [data, error] = await httpTranslationsService.save(payload, 'System');

    expect(translationsApi.post).toHaveBeenCalledWith(payload, 'System');
    expect(error).toBeUndefined();
    expect(data).toEqual(saved);
  });

  it('save maps a FetchResponseError into an ApiResponse error', async () => {
    const fetchError = new FetchResponseError('boom', {
      status: 400,
      json: { message: 'bad' },
    });
    jest
      .mocked(translationsApi.post)
      .mockImplementation(async () => fetchError as unknown as ClientTranslationSchema[]);

    const [data, error] = await httpTranslationsService.save([], 'System');

    expect(data).toBeUndefined();
    expect(error?.status).toBe(400);
    expect(error?.message).toBe('boom');
  });
});
