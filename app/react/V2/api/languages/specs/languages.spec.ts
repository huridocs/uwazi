/**
 * @jest-environment node
 */
import { apiClient } from '#V2/api/client.js';
import {
  addLanguage,
  deleteLanguage,
  getAll,
  populateTranslations,
  setDefaultLanguage,
} from '../index.js';

jest.mock('#V2/api/client.js', () => ({
  apiClient: {
    getJson: jest.fn(),
    postJson: jest.fn(),
    deleteJson: jest.fn(),
  },
}));

describe('V2 languages API', () => {
  beforeEach(() => {
    jest.mocked(apiClient.getJson).mockReset();
    jest.mocked(apiClient.postJson).mockReset();
    jest.mocked(apiClient.deleteJson).mockReset();
  });

  it('getAll requests languages', async () => {
    const languages = [{ key: 'en', label: 'English' }];
    jest.mocked(apiClient.getJson).mockResolvedValue([languages]);

    const [data, error] = await getAll();

    expect(error).toBeUndefined();
    expect(data).toEqual(languages);
    expect(apiClient.getJson).toHaveBeenCalledWith('languages', {}, { headers: undefined });
  });

  it('addLanguage posts the selected languages', async () => {
    jest.mocked(apiClient.postJson).mockResolvedValue([undefined]);

    const payload = [{ key: 'es' as const, label: 'Spanish' }];
    const [, error] = await addLanguage(payload);

    expect(error).toBeUndefined();
    expect(apiClient.postJson).toHaveBeenCalledWith('translations/languages', payload, {
      headers: undefined,
    });
  });

  it('deleteLanguage deletes by key', async () => {
    jest.mocked(apiClient.deleteJson).mockResolvedValue([undefined]);

    const [, error] = await deleteLanguage('es');

    expect(error).toBeUndefined();
    expect(apiClient.deleteJson).toHaveBeenCalledWith(
      'translations/languages',
      { key: 'es' },
      { headers: undefined }
    );
  });

  it('setDefaultLanguage posts the language key', async () => {
    jest.mocked(apiClient.postJson).mockResolvedValue([undefined]);

    const [, error] = await setDefaultLanguage('es');

    expect(error).toBeUndefined();
    expect(apiClient.postJson).toHaveBeenCalledWith(
      'translations/setasdeafult',
      { key: 'es' },
      { headers: undefined }
    );
  });

  it('populateTranslations posts the locale', async () => {
    jest.mocked(apiClient.postJson).mockResolvedValue([undefined]);

    const [, error] = await populateTranslations('es');

    expect(error).toBeUndefined();
    expect(apiClient.postJson).toHaveBeenCalledWith(
      'translations/populate',
      { locale: 'es' },
      { headers: undefined }
    );
  });
});
