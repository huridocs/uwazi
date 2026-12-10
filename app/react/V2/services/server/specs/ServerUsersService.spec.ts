import type { ServerApiClient } from '#api-client';
import { createServerUsersService } from '../ServerUsersService.js';

const getAll = jest.fn();
const getCurrent = jest.fn();
const api = { users: { getAll, getCurrent } } as unknown as ServerApiClient;
const service = createServerUsersService(api);

describe('ServerUsersService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getAll returns rows from the SSR API client', async () => {
    const users = [
      {
        _id: 'u1',
        username: 'admin',
        role: 'admin' as const,
        email: 'admin@uwazi.io',
      },
    ];
    getAll.mockResolvedValue(users);

    const [data, error] = await service.getAll();

    expect(getAll).toHaveBeenCalledWith();
    expect(error).toBeUndefined();
    expect(data).toEqual(users);
  });

  it('getCurrent maps the logged-in user', async () => {
    getCurrent.mockResolvedValue({
      _id: 'u1',
      username: 'admin',
      role: 'admin',
      email: 'admin@uwazi.io',
      groups: [{ _id: 'g1', name: 'Editors' }],
    });

    const [data, error] = await service.getCurrent();

    expect(error).toBeUndefined();
    expect(data).toEqual({
      _id: 'u1',
      username: 'admin',
      role: 'admin',
      email: 'admin@uwazi.io',
      groups: [{ _id: 'g1', name: 'Editors' }],
      using2fa: undefined,
      accountLocked: undefined,
    });
  });

  it('getCurrent returns unauthorized when anonymous', async () => {
    getCurrent.mockResolvedValue({});

    const [data, error] = await service.getCurrent();

    expect(data).toBeUndefined();
    expect(error?.status).toBe(401);
  });
});
