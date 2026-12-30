/**
 * @jest-environment node
 */
import { ApiError } from '#shared/apiClient/index.js';
import { apiClient } from '#V2/api/client.js';
import { get, getV2 } from '../index.js';

jest.mock('#V2/api/client.js', () => ({
  apiClient: {
    getJson: jest.fn(),
    postJson: jest.fn(),
  },
}));

describe('V2 translations API reads', () => {
  beforeEach(() => {
    jest.mocked(apiClient.getJson).mockReset();
  });

  it('get requests legacy translations and returns rows', async () => {
    const rows = [{ locale: 'en', contexts: [] }];
    jest.mocked(apiClient.getJson).mockResolvedValue([{ rows }]);

    const [data, error] = await get();

    expect(error).toBeUndefined();
    expect(data).toEqual(rows);
    expect(apiClient.getJson).toHaveBeenCalledWith('translations', {}, { headers: undefined });
  });

  it('get forwards context query and request headers', async () => {
    jest.mocked(apiClient.getJson).mockResolvedValue([{ rows: [] }]);

    await get({ cookie: 'sid=1' }, { context: 'System' });

    expect(apiClient.getJson).toHaveBeenCalledWith(
      'translations',
      { context: 'System' },
      { headers: { cookie: 'sid=1' } }
    );
  });

  it('get returns the apiClient error', async () => {
    const apiError = new ApiError('fail', { kind: 'http', status: 500 });
    jest.mocked(apiClient.getJson).mockResolvedValue([undefined, apiError]);

    const [data, error] = await get();

    expect(data).toBeUndefined();
    expect(error).toEqual(apiError);
  });

  it('getV2 requests translation entries', async () => {
    const entries = [
      {
        key: 'Search',
        value: 'Buscar',
        language: 'es' as const,
        context: { id: 'System', label: 'System', type: 'Uwazi UI' },
      },
    ];
    jest.mocked(apiClient.getJson).mockResolvedValue([entries]);

    const [data, error] = await getV2();

    expect(error).toBeUndefined();
    expect(data).toEqual(entries);
    expect(apiClient.getJson).toHaveBeenCalledWith('v2/translations', {}, { headers: undefined });
  });

  it('getV2 returns the apiClient error', async () => {
    const apiError = new ApiError('fail', { kind: 'http', status: 500 });
    jest.mocked(apiClient.getJson).mockResolvedValue([undefined, apiError]);

    const [data, error] = await getV2();

    expect(data).toBeUndefined();
    expect(error).toEqual(apiError);
  });
});
