/**
 * @jest-environment ./jestJsdomWithFetchEnvironment.cjs
 */
import type { LoaderFunctionArgs } from 'react-router';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react/pure';
import { Users } from '../Users.js';
import { createUsersLoader } from '../createUsersLoader.js';
import { createTestServices } from '#V2/testing/createTestServices.js';
import { renderRoute } from '#V2/testing/renderRoute.js';
import type { Group, User } from '../types.js';
import { createUsersSettingsTree } from './mountUsersSettings.js';
import { groups, users } from './fixtures.js';

const bannerWithText = (text: string) => (_: string, element: Element | null) =>
  element?.getAttribute('role') === 'status' && (element.textContent || '').includes(text);

const waitForUsersTable = async () => {
  await waitFor(() => {
    expect(screen.getByRole('table')).toHaveTextContent('admin');
  });
};

const dismissBanner = async (message: string) => {
  const banner = await screen.findByText(bannerWithText(message));
  fireEvent.click(within(banner).getByRole('button', { name: /Dismiss/i }));
  await waitFor(() => {
    expect(screen.queryByText(bannerWithText(message))).not.toBeInTheDocument();
  });
};

describe('Settings Users', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(jest.fn());
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  describe('createUsersLoader', () => {
    it('returns users and groups with rowId', async () => {
      const getAllUsersMock = jest.fn().mockResolvedValue([users, undefined]);
      const getAllGroupsMock = jest.fn().mockResolvedValue([groups, undefined]);
      const testServices = createTestServices({
        users: { getAll: getAllUsersMock },
        userGroups: { getAll: getAllGroupsMock },
      });

      const result = (await createUsersLoader(testServices)({})({
        params: {},
        request: new Request('http://test/settings/users'),
        context: {},
      } as unknown as LoaderFunctionArgs)) as { users: User[]; groups: Group[] };

      expect(getAllUsersMock).toHaveBeenCalledWith({ headers: {} });
      expect(getAllGroupsMock).toHaveBeenCalledWith({ headers: {} });
      expect(result.users[0].rowId).toBe('user1');
      expect(result.groups[0].rowId).toBe('group1');
    });
  });

  describe('Users list', () => {
    it('renders users from the loader', async () => {
      renderRoute({
        Component: Users,
        createLoader: services => createUsersLoader(services)({}),
        services: {
          users: { getAll: jest.fn().mockResolvedValue([users, undefined]) },
          userGroups: { getAll: jest.fn().mockResolvedValue([groups, undefined]) },
        },
      });

      await waitFor(() => {
        expect(screen.getByTestId('settings-users')).toBeInTheDocument();
      });

      expect(screen.getByRole('table')).toHaveTextContent('admin');
      expect(screen.getByRole('table')).toHaveTextContent('editor');
    });

    it('deletes selected users and revalidates the list', async () => {
      const { tree, users: usersService } = createUsersSettingsTree();
      render(tree);
      await waitForUsersTable();

      const adminRow = screen.getByRole('row', { name: /admin/i });
      fireEvent.click(within(adminRow as HTMLElement).getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: /Delete/i }));

      const modal = await screen.findByTestId('modal');
      fireEvent.change(within(modal).getByLabelText(/Enter your current password/i), {
        target: { value: 'admin' },
      });
      fireEvent.click(within(modal).getByTestId('accept-button'));

      await waitFor(() => {
        expect(usersService.snapshotUsers().map(user => user.username)).toEqual(['editor']);
      });
    });

    it('shows a dismissible success banner above the table after bulk password reset', async () => {
      const message = 'Instructions to reset the password were sent to 2 Users.';
      render(createUsersSettingsTree().tree);
      await waitForUsersTable();

      fireEvent.click(
        within(screen.getByRole('row', { name: /Select admin Password/i })).getByRole('checkbox')
      );
      fireEvent.click(
        within(screen.getByRole('row', { name: /Select editor Password/i })).getByRole('checkbox')
      );
      fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));
      fireEvent.click(within(await screen.findByTestId('modal')).getByTestId('accept-button'));

      await dismissBanner(message);
    });
  });

  describe('User editor password reset', () => {
    it('shows a dismissible success banner under Reset Password with the user email', async () => {
      const message = 'Instructions to reset the password were sent to admin@example.com.';
      const { tree, users: usersService } = createUsersSettingsTree();
      const requestPasswordReset = jest.spyOn(usersService, 'requestPasswordReset');
      render(tree);
      await waitForUsersTable();

      fireEvent.click(
        within(screen.getByRole('row', { name: /Select admin Password/i })).getByRole('button', {
          name: /Edit/i,
        })
      );
      fireEvent.click(await screen.findByRole('button', { name: /^Reset Password$/i }));
      await waitFor(() => expect(requestPasswordReset).toHaveBeenCalled());
      await dismissBanner(message);
    });
  });
});
