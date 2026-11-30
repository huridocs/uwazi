import { getStore } from '#shared/atomStore/index.js';
import { userAtom } from '#V2/atoms/index.js';
import { createLibraryLoader } from '../loader.js';
import { createTestServices } from '#V2/testing/createTestServices.js';

const searchLibrary = jest.fn();

const runLoader = (url: string) =>
  createLibraryLoader(createTestServices({ search: { searchLibrary } }))()({
    request: new Request(url),
    params: {},
    context: undefined,
  } as never);

describe('library loader permissions', () => {
  beforeEach(() => {
    getStore().set(userAtom, undefined);
    searchLibrary.mockReset();
    searchLibrary.mockResolvedValue([
      {
        rows: [{ title: 'Entity 1', sharedId: 'abc', template: 't1' }],
        totalRows: 1,
        aggregations: { templates: [], published: { published: 1, restricted: 0 }, properties: {} },
      },
    ]);
  });

  it('asks an admin for permission aggregations and sends the assignee filter', async () => {
    getStore().set(userAtom, {
      _id: 'admin1',
      role: 'admin',
      username: 'admin',
      email: 'admin@example.com',
    });

    await runLoader(
      'http://localhost/en/libraryv2?permissionFilters=(read:(user1),write:(group1))&permissionsAnd=1'
    );

    expect(searchLibrary).toHaveBeenCalledWith(
      expect.objectContaining({
        aggregatePermissionsByUsers: true,
        permissionFilters: [
          { level: 'read', refId: 'user1' },
          { level: 'write', refId: 'group1' },
        ],
        permissionsAnd: true,
      }),
      expect.anything()
    );
  });

  it('drops a leftover permission filter when the viewer is not an admin', async () => {
    getStore().set(userAtom, {
      _id: 'ed1',
      role: 'editor',
      username: 'ed',
      email: 'ed@example.com',
    });

    await runLoader('http://localhost/en/libraryv2?permissionFilters=(read:(user1))');

    const [[query]] = searchLibrary.mock.calls;
    expect(query.permissionFilters).toBeUndefined();
    expect(query.aggregatePermissionsByUsers).toBeUndefined();
  });
});
