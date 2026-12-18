/**
 * @jest-environment jsdom
 */
import * as settingsApi from '#V2/api/settings/index.js';
import { httpSettingsService } from '../HttpSettingsService.js';

jest.mock('#V2/api/settings', () => ({
  get: jest.fn(),
  getLinks: jest.fn(),
  save: jest.fn(),
  saveLinks: jest.fn(),
}));

describe('HttpSettingsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('get delegates to the settings API', async () => {
    const settings = { site_name: 'Uwazi', version: 2 };
    jest.mocked(settingsApi.get).mockResolvedValue([settings, undefined]);

    const [data, error] = await httpSettingsService.get({ headers: { cookie: 'a=1' } });

    expect(settingsApi.get).toHaveBeenCalledWith({ cookie: 'a=1' });
    expect(error).toBeUndefined();
    expect(data).toEqual(settings);
  });

  it('save posts settings with version through the settings API', async () => {
    const payload = { site_name: 'Uwazi', version: 2 };
    const saved = { site_name: 'Uwazi', version: 3 };
    jest.mocked(settingsApi.save).mockResolvedValue([saved, undefined]);

    const [data, error] = await httpSettingsService.save(payload);

    expect(settingsApi.save).toHaveBeenCalledWith(payload, undefined);
    expect(error).toBeUndefined();
    expect(data).toEqual(saved);
  });

  it('getLinks delegates to the settings API', async () => {
    const links = [{ title: 'Home', type: 'link' as const, url: '/' }];
    jest.mocked(settingsApi.getLinks).mockResolvedValue([links, undefined]);

    const [data, error] = await httpSettingsService.getLinks();

    expect(settingsApi.getLinks).toHaveBeenCalledWith(undefined);
    expect(error).toBeUndefined();
    expect(data).toEqual(links);
  });
});
