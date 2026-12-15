/**
 * @jest-environment node
 */
import { apiClient } from '#V2/api/client.js';
import { get, getLinks, getStats, save, saveLinks } from '../index.js';

jest.mock('#V2/api/client.js', () => ({
  apiClient: {
    getJson: jest.fn(),
    postJson: jest.fn(),
  },
}));

describe('V2 settings API', () => {
  beforeEach(() => {
    jest.mocked(apiClient.getJson).mockReset();
    jest.mocked(apiClient.postJson).mockReset();
  });

  it('get requests settings', async () => {
    const settings = { site_name: 'Uwazi', version: 3 };
    jest.mocked(apiClient.getJson).mockResolvedValue([settings]);

    const [data, error] = await get();

    expect(error).toBeUndefined();
    expect(data).toEqual(settings);
    expect(apiClient.getJson).toHaveBeenCalledWith('settings', {}, { headers: undefined });
  });

  it('save posts settings including version', async () => {
    const payload = { site_name: 'Uwazi', version: 3 };
    const saved = { site_name: 'Uwazi', version: 4 };
    jest.mocked(apiClient.postJson).mockResolvedValue([saved]);

    const [data, error] = await save(payload);

    expect(error).toBeUndefined();
    expect(data).toEqual(saved);
    expect(apiClient.postJson).toHaveBeenCalledWith('settings', payload, { headers: undefined });
  });

  it('getLinks requests menu links', async () => {
    const links = [{ title: 'Home', type: 'link' as const, url: '/' }];
    jest.mocked(apiClient.getJson).mockResolvedValue([links]);

    const [data, error] = await getLinks();

    expect(error).toBeUndefined();
    expect(data).toEqual(links);
    expect(apiClient.getJson).toHaveBeenCalledWith('settings/links', {}, { headers: undefined });
  });

  it('saveLinks posts menu links', async () => {
    const links = [{ title: 'Home', type: 'link' as const, url: '/' }];
    const settings = { links, version: 2 };
    jest.mocked(apiClient.postJson).mockResolvedValue([settings]);

    const [data, error] = await saveLinks(links);

    expect(error).toBeUndefined();
    expect(data).toEqual(settings);
    expect(apiClient.postJson).toHaveBeenCalledWith('settings/links', links, {
      headers: undefined,
    });
  });

  it('getStats requests collection stats', async () => {
    const stats = {
      users: { total: 1, admin: 1, editor: 0, collaborator: 0 },
      files: { total: 0 },
      entities: { total: 0 },
      storage: { total: 0 },
    };
    jest.mocked(apiClient.getJson).mockResolvedValue([stats]);

    const [data, error] = await getStats();

    expect(error).toBeUndefined();
    expect(data).toEqual(stats);
    expect(apiClient.getJson).toHaveBeenCalledWith('stats', {}, { headers: undefined });
  });
});
