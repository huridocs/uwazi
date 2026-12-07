import type { ServerApiClient } from '#api-client';
import { TemplatesDAOFactory } from '#api/core/infrastructure/factories/TemplatesDAOFactory.js';
import { EntitiesQueryServiceFactory } from '#api/core/infrastructure/factories/EntitiesQueryServiceFactory.js';
import { createServerTemplatesService } from '../ServerTemplatesService.js';

const getAll = jest.fn();
const api = { templates: { getAll } } as unknown as ServerApiClient;
const ctx = { headers: { cookie: 'session=1' } };
const service = createServerTemplatesService(api, ctx);

describe('ServerTemplatesService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('getAll returns rows from the SSR API client', async () => {
    getAll.mockResolvedValue({
      rows: [
        { _id: 'tmpl1', name: 'Document' },
        { _id: 'tmpl2', name: 'Case' },
      ],
    });

    const [data, error] = await service.getAll();

    expect(getAll).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual([
      { _id: 'tmpl1', name: 'Document' },
      { _id: 'tmpl2', name: 'Case' },
    ]);
  });

  it('getById still uses the templates DAO (not on the SSR client)', async () => {
    jest.spyOn(TemplatesDAOFactory, 'default').mockReturnValue({
      get: async () => [{ _id: { toString: () => 'tmpl1' }, name: 'Document' }],
    } as never);

    const [data, error] = await service.getById('tmpl1');

    expect(error).toBeUndefined();
    expect(data).toEqual({ _id: 'tmpl1', name: 'Document' });
  });

  it('checkEntityCounts returns every template count', async () => {
    jest.spyOn(EntitiesQueryServiceFactory, 'default').mockReturnValue({
      countByTemplates: async () => ({ tmpl1: 4, tmpl2: 0 }),
      countByTemplate: async () => 0,
    } as never);

    const [data, error] = await service.checkEntityCounts();

    expect(error).toBeUndefined();
    expect(data).toEqual({ tmpl1: 4, tmpl2: 0 });
  });

  it('upsert returns not implemented', async () => {
    const [data, error] = await service.upsert({ name: 'Document' });

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('delete returns not implemented', async () => {
    const [data, error] = await service.delete(['tmpl1']);

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('setDefault returns not implemented', async () => {
    const [data, error] = await service.setDefault('tmpl1');

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
