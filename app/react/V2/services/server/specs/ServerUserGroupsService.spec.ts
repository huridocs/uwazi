import type { ServerApiClient } from '#api-client';
import { createServerUserGroupsService } from '../ServerUserGroupsService.js';

const getAll = jest.fn();
const api = { userGroups: { getAll } } as unknown as ServerApiClient;
const service = createServerUserGroupsService(api);

const groups = [
  {
    _id: 'group-1',
    name: 'Group 1',
    members: [
      { refId: 'user-1', username: 'user1', role: 'admin', email: 'user1@test.com' },
      { refId: 'orphan' },
    ],
  },
];

describe('ServerUserGroupsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll should return the SSR API client rows unchanged', async () => {
    getAll.mockResolvedValue(groups);

    const [data, error] = await service.getAll();

    expect(error).toBeUndefined();
    expect(data).toEqual(groups);
    expect(getAll).toHaveBeenCalledWith();
  });

  it('getAll should let an unrecognized read failure propagate', async () => {
    getAll.mockRejectedValue(new Error('boom'));

    await expect(service.getAll()).rejects.toThrow('boom');
  });

  it('upsert returns not implemented', async () => {
    const [data, error] = await service.upsert({ name: 'Group 1', members: [] });

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });

  it('delete returns not implemented', async () => {
    const [data, error] = await service.delete([{ name: 'Group 1', members: [] }]);

    expect(data).toBeUndefined();
    expect(error?.message).toContain('Not implemented');
  });
});
