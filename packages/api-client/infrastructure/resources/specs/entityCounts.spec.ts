import { entitiesRoutes } from '#api/entities.v2/routes/index.js';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';

import { ParityHarness, callers } from './ParityHarness.js';

const factory = getFixturesFactory();
const harness = new ParityHarness(entitiesRoutes);

describe('entity counts client', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp(
      {
        settings: [{ languages: [{ key: 'en', label: 'English', default: true }] }],
        templates: [factory.template('document'), factory.template('empty')],
        entities: [
          factory.entity('published', 'document', {}, { published: true }),
          factory.entity('restricted', 'document', {}, { published: false }),
        ],
      },
      'api_client_entity_counts'
    );
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  it.each([
    ['admin', callers.admin],
    ['anonymous', callers.anonymous],
  ])(
    'countByTemplates should match GET /api/v2/entities/count_by_template for %s',
    async (_label, caller) => {
      const { http, client } = await harness
        .as(caller)
        .outcomes('/api/v2/entities/count_by_template', async c => c.entities.countByTemplates());

      expect(client).toEqual(http);
    }
  );

  it('countByTemplates should only count what the caller can read', async () => {
    const counts = await harness
      .as(callers.anonymous)
      .client(async c => c.entities.countByTemplates());

    expect(counts).toEqual({ [factory.idString('document')]: 1, [factory.idString('empty')]: 0 });
  });

  it.each([
    ['admin', callers.admin],
    ['anonymous', callers.anonymous],
  ])(
    'countByTemplate should match GET /api/v2/entities/count_by_template?templateId for %s',
    async (_label, caller) => {
      const templateId = factory.idString('document');
      const { http, client } = await harness
        .as(caller)
        .outcomes(
          '/api/v2/entities/count_by_template',
          async c => c.entities.countByTemplate({ templateId }),
          {
            query: { templateId },
          }
        );

      expect(client).toEqual(http);
    }
  );

  it('countByTemplate should answer the count of one template', async () => {
    const count = await harness
      .as(callers.admin)
      .client(async c => c.entities.countByTemplate({ templateId: factory.idString('document') }));

    expect(count).toBe(2);
  });
});
