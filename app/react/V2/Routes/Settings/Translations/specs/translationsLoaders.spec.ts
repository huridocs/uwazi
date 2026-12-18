import type { LoaderFunctionArgs } from 'react-router';
import { ClientTranslationSchema } from '#app/istore.js';
import { createTestServices } from '#V2/testing/createTestServices.js';
import { createTranslationsListLoader } from '../createTranslationsListLoader.js';
import { createEditTranslationsLoader } from '../createEditTranslationsLoader.js';

const loaderArgs = (params: Record<string, string> = {}): LoaderFunctionArgs =>
  ({
    params,
    request: {} as Request,
    context: {},
  }) as unknown as LoaderFunctionArgs;

const translations: ClientTranslationSchema[] = [
  {
    locale: 'en',
    contexts: [
      {
        id: 'System',
        label: 'System',
        type: 'Uwazi UI',
        values: { Zebra: 'Zebra', Apple: 'Apple' },
      },
    ],
  },
];

describe('Translations settings loaders', () => {
  describe('createTranslationsListLoader', () => {
    it('returns legacy translations from the injected service', async () => {
      const getLegacy = jest.fn().mockResolvedValue([translations, undefined]);
      const services = createTestServices({ translations: { getLegacy } });

      const result = await createTranslationsListLoader(services)({})(loaderArgs());

      expect(getLegacy).toHaveBeenCalledWith({}, { headers: {} });
      expect(result).toEqual(translations);
    });

    it('throws when the service returns an error', async () => {
      const error = { status: 500, message: 'fail', name: 'ApiError' };
      const getLegacy = jest.fn().mockResolvedValue([undefined, error]);
      const services = createTestServices({ translations: { getLegacy } });

      await expect(createTranslationsListLoader(services)({})(loaderArgs())).rejects.toMatchObject({
        init: { status: 500 },
      });
    });
  });

  describe('createEditTranslationsLoader', () => {
    it('fetches by context and returns sorted translation keys with settings', async () => {
      const getLegacy = jest.fn().mockResolvedValue([translations, undefined]);
      const services = createTestServices({ translations: { getLegacy } });

      const result = (await createEditTranslationsLoader(services)({})(
        loaderArgs({ context: 'System' })
      )) as {
        translations: ClientTranslationSchema[];
        settings: unknown;
      };

      expect(getLegacy).toHaveBeenCalledWith({ context: 'System' }, { headers: {} });
      expect(Object.keys(result.translations[0].contexts[0].values)).toEqual(['Apple', 'Zebra']);
      expect(result).toHaveProperty('settings');
    });

    it('throws when the service returns an error', async () => {
      const error = { status: 404, message: 'missing', name: 'ApiError' };
      const getLegacy = jest.fn().mockResolvedValue([undefined, error]);
      const services = createTestServices({ translations: { getLegacy } });

      await expect(
        createEditTranslationsLoader(services)({})(loaderArgs({ context: 'System' }))
      ).rejects.toMatchObject({ init: { status: 404 } });
    });
  });
});
