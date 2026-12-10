import { translationsRoutes } from '#api/core/infrastructure/express/translation/routes.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';

import { ParityHarness, callers } from './ParityHarness.js';

const harness = new ParityHarness(translationsRoutes);

describe('languages client', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({
      settings: [{ languages: [{ key: 'en', label: 'English', default: true }] }],
    });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  it('getAll should match GET /api/languages', async () => {
    const http = await harness.as(callers.anonymous).http('/api/languages');
    const client = await harness.as(callers.anonymous).client(async c => c.languages.getAll());

    expect(http.status).toBe(200);
    expect(client).toEqual(http.body);
    expect(Array.isArray(client)).toBe(true);
    expect(client.length).toBeGreaterThan(0);
  });
});
