import type { ServerApiClient } from '#api-client';
import { createServerSettingsService } from '../ServerSettingsService.js';

const get = jest.fn();
const getLinks = jest.fn();
const api = { settings: { get, getLinks } } as unknown as ServerApiClient;
const service = createServerSettingsService(api);

describe('ServerSettingsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('get returns settings from the SSR API client including version', async () => {
    const settings = { site_name: 'Uwazi', version: 5 };
    get.mockResolvedValue(settings);

    const [data, error] = await service.get();

    expect(get).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual(settings);
    expect(data?.version).toBe(5);
  });

  it('getLinks returns menu links from the SSR API client', async () => {
    const links = [{ title: 'Home', type: 'link' as const, url: '/' }];
    getLinks.mockResolvedValue(links);

    const [data, error] = await service.getLinks();

    expect(getLinks).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual(links);
  });

  it('save returns not implemented', async () => {
    const [data, error] = await service.save({ site_name: 'Uwazi', version: 1 });

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('saveLinks returns not implemented', async () => {
    const [data, error] = await service.saveLinks([]);

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
