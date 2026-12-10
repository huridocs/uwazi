import type { ServerApiClient } from '#api-client';
import { createServerLanguagesService } from '../ServerLanguagesService.js';

const getAll = jest.fn();
const api = { languages: { getAll } } as unknown as ServerApiClient;
const service = createServerLanguagesService(api);

describe('ServerLanguagesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll returns available languages from the SSR API client', async () => {
    const languages = [{ key: 'en', label: 'English', translationAvailable: true }];
    getAll.mockResolvedValue(languages);

    const [data, error] = await service.getAll();

    expect(getAll).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual(languages);
  });

  it('addLanguage returns not implemented', async () => {
    const [data, error] = await service.addLanguage([{ key: 'es', label: 'Spanish' }]);

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('deleteLanguage returns not implemented', async () => {
    const [data, error] = await service.deleteLanguage('es');

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
