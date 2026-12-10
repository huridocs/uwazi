/**
 * @jest-environment jsdom
 */
import * as languagesApi from '#V2/api/languages/index.js';
import { httpLanguagesService } from '../HttpLanguagesService.js';

jest.mock('#V2/api/languages', () => ({
  getAll: jest.fn(),
  addLanguage: jest.fn(),
  deleteLanguage: jest.fn(),
  setDefaultLanguage: jest.fn(),
  populateTranslations: jest.fn(),
}));

describe('HttpLanguagesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll delegates to the languages API', async () => {
    const languages = [{ key: 'en' as const, label: 'English' }];
    jest.mocked(languagesApi.getAll).mockResolvedValue([languages, undefined]);

    const [data, error] = await httpLanguagesService.getAll({ headers: { cookie: 'a=1' } });

    expect(languagesApi.getAll).toHaveBeenCalledWith({ cookie: 'a=1' });
    expect(error).toBeUndefined();
    expect(data).toEqual(languages);
  });

  it('addLanguage delegates to the languages API', async () => {
    const payload = [{ key: 'es' as const, label: 'Spanish' }];
    jest.mocked(languagesApi.addLanguage).mockResolvedValue([undefined, undefined]);

    const [, error] = await httpLanguagesService.addLanguage(payload);

    expect(languagesApi.addLanguage).toHaveBeenCalledWith(payload, undefined);
    expect(error).toBeUndefined();
  });

  it('deleteLanguage delegates to the languages API', async () => {
    jest.mocked(languagesApi.deleteLanguage).mockResolvedValue([undefined, undefined]);

    const [, error] = await httpLanguagesService.deleteLanguage('es');

    expect(languagesApi.deleteLanguage).toHaveBeenCalledWith('es', undefined);
    expect(error).toBeUndefined();
  });
});
