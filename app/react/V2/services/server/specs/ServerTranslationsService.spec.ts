import type { ServerApiClient } from '#api-client';
import { createServerTranslationsService } from '../ServerTranslationsService.js';

const getLegacy = jest.fn();
const getEntries = jest.fn();
const api = { translations: { getLegacy, getEntries } } as unknown as ServerApiClient;
const service = createServerTranslationsService(api);

describe('ServerTranslationsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getLegacy returns rows from the SSR API client', async () => {
    const rows = [{ locale: 'en', contexts: [] }];
    getLegacy.mockResolvedValue({ rows });

    const [data, error] = await service.getLegacy({ context: 'System' });

    expect(getLegacy).toHaveBeenCalledWith({ context: 'System' });
    expect(error).toBeUndefined();
    expect(data).toEqual(rows);
  });

  it('getLegacy returns an empty array when rows are missing', async () => {
    getLegacy.mockResolvedValue({});

    const [data, error] = await service.getLegacy();

    expect(getLegacy).toHaveBeenCalledWith({});
    expect(error).toBeUndefined();
    expect(data).toEqual([]);
  });

  it('getEntries returns translation entries from the SSR API client', async () => {
    const entries = [
      {
        key: 'Search',
        value: 'Buscar',
        language: 'es',
        context: { id: 'System', label: 'System', type: 'Uwazi UI' },
      },
    ];
    getEntries.mockResolvedValue(entries);

    const [data, error] = await service.getEntries();

    expect(getEntries).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual(entries);
  });

  it('getLegacy lets an unrecognized read failure propagate', async () => {
    getLegacy.mockRejectedValue(new Error('boom'));

    await expect(service.getLegacy()).rejects.toThrow('boom');
  });

  it('save returns not implemented (api-client is SSR/read-only)', async () => {
    const [data, error] = await service.save([], 'System');

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
