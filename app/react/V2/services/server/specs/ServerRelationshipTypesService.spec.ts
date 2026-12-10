import type { ServerApiClient } from '#api-client';
import { createServerRelationshipTypesService } from '../ServerRelationshipTypesService.js';

const getAll = jest.fn();
const countByTypes = jest.fn();
const api = { relationshipTypes: { getAll, countByTypes } } as unknown as ServerApiClient;
const service = createServerRelationshipTypesService(api);

describe('ServerRelationshipTypesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll returns rows from the SSR API client', async () => {
    getAll.mockResolvedValue({
      rows: [
        { _id: 'rel1', name: 'Related to' },
        { _id: 'rel2', name: 'Part of' },
      ],
    });

    const [data, error] = await service.getAll();

    expect(getAll).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual([
      { _id: 'rel1', name: 'Related to' },
      { _id: 'rel2', name: 'Part of' },
    ]);
  });

  it('countByTypes returns counts from the SSR API client', async () => {
    countByTypes.mockResolvedValue({ rel1: 2, rel2: 0 });

    const [data, error] = await service.countByTypes();

    expect(countByTypes).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual({ rel1: 2, rel2: 0 });
  });

  it('upsert returns not implemented', async () => {
    const [data, error] = await service.upsert({ name: 'Related to' });

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('delete returns not implemented', async () => {
    const [data, error] = await service.delete(['rt1']);

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
