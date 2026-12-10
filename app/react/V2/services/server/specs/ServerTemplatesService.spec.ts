import type { ServerApiClient } from '#api-client';
import { ServerApiError } from '#api-client';
import { createServerTemplatesService } from '../ServerTemplatesService.js';

const getAll = jest.fn();
const getById = jest.fn();
const countByTemplates = jest.fn();
const countByTemplate = jest.fn();
const api = {
  templates: { getAll, getById },
  entities: { countByTemplates, countByTemplate },
} as unknown as ServerApiClient;
const service = createServerTemplatesService(api);

describe('ServerTemplatesService', () => {
  beforeEach(() => {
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

  it('getById returns the template from the SSR API client', async () => {
    getById.mockResolvedValue({ _id: 'tmpl1', name: 'Document' });

    const [data, error] = await service.getById('tmpl1');

    expect(getById).toHaveBeenCalledWith('tmpl1');
    expect(error).toBeUndefined();
    expect(data).toEqual({ _id: 'tmpl1', name: 'Document' });
  });

  it('getById returns undefined on 404', async () => {
    getById.mockRejectedValue(new ServerApiError(404, 'Not found'));

    const [data, error] = await service.getById('missing');

    expect(error).toBeUndefined();
    expect(data).toBeUndefined();
  });

  it('checkEntityCounts returns every template count', async () => {
    countByTemplates.mockResolvedValue({ tmpl1: 4, tmpl2: 0 });

    const [data, error] = await service.checkEntityCounts();

    expect(countByTemplates).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual({ tmpl1: 4, tmpl2: 0 });
  });

  it('checkEntityCount returns one template count', async () => {
    countByTemplate.mockResolvedValue(4);

    const [data, error] = await service.checkEntityCount('tmpl1');

    expect(countByTemplate).toHaveBeenCalledWith({ templateId: 'tmpl1' });
    expect(error).toBeUndefined();
    expect(data).toBe(4);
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
