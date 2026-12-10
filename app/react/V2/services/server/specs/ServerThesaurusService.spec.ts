import type { ServerApiClient } from '#api-client';
import { createServerThesaurusService } from '../ServerThesaurusService.js';

const getAll = jest.fn();
const api = { thesauri: { getAll } } as unknown as ServerApiClient;
const service = createServerThesaurusService(api);

describe('ServerThesaurusService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll returns rows from the SSR API client', async () => {
    getAll.mockResolvedValue({
      rows: [{ _id: 'thesaurus1', name: 'Colors', values: [] }],
    });

    const [data, error] = await service.getAll();

    expect(getAll).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual([{ _id: 'thesaurus1', name: 'Colors', values: [] }]);
  });

  it('getById returns matching row', async () => {
    getAll.mockResolvedValue({
      rows: [{ _id: 'thesaurus1', name: 'Colors', values: [] }],
    });

    const [data, error] = await service.getById('thesaurus1');

    expect(getAll).toHaveBeenCalledWith({ _id: 'thesaurus1' });
    expect(error).toBeUndefined();
    expect(data).toEqual({ _id: 'thesaurus1', name: 'Colors', values: [] });
  });

  it('getById returns undefined when not found', async () => {
    getAll.mockResolvedValue({ rows: [] });

    const [data, error] = await service.getById('missing');

    expect(error).toBeUndefined();
    expect(data).toBeUndefined();
  });

  it('upsert returns not implemented', async () => {
    const [data, error] = await service.upsert({ name: 'Colors', values: [] });

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
