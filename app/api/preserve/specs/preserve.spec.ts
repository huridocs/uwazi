import { ExternalServiceError } from '#errors';
import { testingEnvironment, SettingsDSWithContext } from '#api/utils/testingEnvironment.js';
import templates from '#api/core/v1_layer/templates/index.js';
import thesauri from '#api/core/v1_layer/thesauri/index.js';
import request from '#shared/JSONRequest.js';
import { PreserveConfig } from '#shared/types/settingsType.js';
import fixtures, { userId1, userId2 } from './fixtures.js';
import { Preserve } from '../preserve.js';

describe('Preserve', () => {
  const user = { _id: userId1 };
  beforeAll(async () => {
    jest.spyOn(request, 'post').mockImplementation(async () =>
      Promise.resolve({
        json: { data: { token: 'sometoken' } },
        status: 200,
        headers: new Headers(),
        cookie: 'cookie',
        endpoint: { url: 'fake url', method: 'GET' },
      })
    );
    await testingEnvironment.setUp(fixtures, 'preserve-index');
  });
  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe('setup()', () => {
    describe('pass', () => {
      it('should create a thesauri, template and a config when no config is found.', async () => {
        await testingEnvironment.runWithContext(async () => Preserve.setup('en', user));
        const savedSettings: any = await SettingsDSWithContext.default().find();
        const configs: PreserveConfig['config'] = savedSettings.features.preserve.config;
        const config = configs.find(conf => conf.user!.toString() === user._id.toString());
        expect(config?.template).toBeDefined();
        const template = await templates.getById(config!.template.toString());
        expect(template?.name).toBe('Preserve');
        expect(template?.properties).toMatchObject([
          {
            type: 'link',
            name: 'url',
            label: 'Url',
          },
          {
            type: 'select',
            name: 'source',
            label: 'Source',
          },
        ]);
        const thesauriId = template?.properties?.find(prop => prop.type === 'select')?.content;
        const thesaurus = await testingEnvironment.runWithContext(async () =>
          thesauri.getById(thesauriId)
        );
        expect(thesaurus?.name).toBe('Preserve');
      });

      it('should not create template if another configs exists in the DB', async () => {
        const savedTemplates = await templates.get();
        await testingEnvironment.runWithContext(async () => Preserve.setup('en', { _id: userId2 }));
        const templatesAfterSetup = await templates.get();
        expect(savedTemplates.length).toEqual(templatesAfterSetup.length);
        const savedSettings: any = await SettingsDSWithContext.default().find();
        const savedConfigs = savedSettings.features.preserve.config;
        expect(savedConfigs[0].template).toEqual(savedConfigs[1].template);
      });
    });

    describe('fail', () => {
      it('should report preserve as unavailable when it does not give a token', async () => {
        const refused = Object.assign(new TypeError('fetch failed'), {
          cause: { code: 'ECONNREFUSED' },
        });
        jest.spyOn(request, 'post').mockRejectedValueOnce(refused);

        await expect(Preserve.requestToken('http://preserve', {})).rejects.toBeInstanceOf(
          ExternalServiceError
        );
      });

      it('should throw an error if preserve feature is not configured', async () => {
        const newSettings = [
          {
            ...fixtures.settings,
            features: {},
          },
        ];
        await testingEnvironment.setUp({ ...fixtures, settings: newSettings }, 'preserve-index');

        await expect(
          testingEnvironment.runWithContext(async () => Preserve.setup('en', { _id: 'someid' }))
        ).rejects.toMatchObject({
          message: 'Preserve configuration not found',
          code: 'preserve.not_configured',
        });
      });
    });
  });
});
