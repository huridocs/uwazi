/** @jest-environment ./jestJsdomWithFetchEnvironment.cjs */
/* eslint-disable react/no-multi-comp */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAtomValue } from 'jotai';
import { ApiError } from '#shared/apiClient/index.js';
import type { Entity } from '#V2/api/entities/types.js';
import { deletedEntityAtom, userAtom } from '#V2/atoms/index.js';
import { requestStatusAtom } from '#V2/atoms/requestStatusAtom.js';
import { EntityScopedProvider } from '#V2/Routes/Entity/Components/context/index.js';
import { entityLoaderCache } from '#V2/Routes/Entity/EntityLoaderCache.js';
import { ServicesProvider } from '#V2/services/index.js';
import { TestAtomStoreProvider, TestRouterContext } from '#V2/testing/index.js';
import { createTestServices } from '#V2/testing/createTestServices.js';
import { MetadataDisplayFooter } from '../MetadataDisplayFooter.js';

const mockNavigate = jest.fn();

jest.mock('react-router', () => {
  const actual = jest.requireActual('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const entity: Entity = {
  _id: 'e1',
  sharedId: 's1',
  title: 'Entity',
  template: 't1',
  language: 'en',
  metadata: {},
  creationDate: 0,
  user: 'user1',
};

const DeletedProbe = () => {
  const deleted = useAtomValue(deletedEntityAtom);
  return <span data-testid="deleted-entity">{deleted}</span>;
};

const NotificationsProbe = () => {
  const { notifications } = useAtomValue(requestStatusAtom);
  return (
    <div data-testid="notifications">
      {notifications.map(notification => (
        <div
          key={notification.id}
          data-testid={`notification-${notification.type}`}
          data-details={notification.details ?? ''}
        >
          {notification.title}
        </div>
      ))}
    </div>
  );
};

const renderFooters = async (deleteFn: jest.Mock) => {
  const services = createTestServices({
    entities: { delete: deleteFn, getBySharedId: async () => [[entity]] },
  });
  render(
    <TestRouterContext loaderData={{ entity, mainDocument: undefined, pagePlaintext: '' }}>
      <ServicesProvider value={services}>
        <TestAtomStoreProvider
          initialValues={[[userAtom, { _id: '1', role: 'admin', name: 'admin' }]]}
        >
          <EntityScopedProvider entity={entity} language="en">
            <DeletedProbe />
            <NotificationsProbe />
            <MetadataDisplayFooter host="side" />
            <MetadataDisplayFooter host="main" />
          </EntityScopedProvider>
        </TestAtomStoreProvider>
      </ServicesProvider>
    </TestRouterContext>
  );
  await waitFor(() => {
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2);
  });
};

const expectButtons = (name: string, disabled: boolean) => {
  screen.getAllByRole('button', { name }).forEach(button => {
    if (disabled) {
      expect(button).toBeDisabled();
      return;
    }
    expect(button).not.toBeDisabled();
  });
};

const expectFooterActions = (disabled: boolean) => {
  expectButtons('Edit', disabled);
  expectButtons('Permissions', disabled);
  expectButtons('Delete', disabled);
};

const confirmDeletes = (...indexes: number[]) => {
  const deletes = screen.getAllByRole('button', { name: 'Delete' });
  indexes.forEach(index => fireEvent.click(deletes[index]));
  const accepts = screen.getAllByTestId('accept-button');
  expect(accepts).toHaveLength(indexes.length);
  accepts.forEach(accept => fireEvent.click(accept));
};

const deferredDelete = () => {
  let resolveDelete: (value: [undefined]) => void = () => undefined;
  const deleteFn = jest.fn(
    async () =>
      new Promise<[undefined]>(resolve => {
        resolveDelete = resolve;
      })
  );
  return {
    deleteFn,
    resolve: async () => {
      await act(async () => {
        resolveDelete([undefined]);
      });
    },
  };
};

describe('MetadataDisplayFooter', () => {
  let invalidateSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    invalidateSpy = jest.spyOn(entityLoaderCache, 'invalidateEntity');
  });

  afterEach(() => {
    invalidateSpy.mockRestore();
  });

  it('renders sibling Edit, Permissions, and Delete buttons per host', async () => {
    await renderFooters(jest.fn().mockResolvedValue([undefined]));
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Permissions' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2);
    screen.getAllByRole('button', { name: 'Delete' }).forEach(button => {
      expect(button.className).toContain('text-seal-label');
      expect(button.className).toContain('bg-seal-tint-40');
    });
    expect(screen.queryByTestId('accept-button')).not.toBeInTheDocument();
  });

  it('shows Copy from with Cancel and Save while editing', async () => {
    await renderFooters(jest.fn().mockResolvedValue([undefined]));
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    expect(await screen.findByRole('button', { name: /Copy from/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('opens a danger confirmation with locked copy and cancels without deleting', async () => {
    const deleteFn = jest.fn().mockResolvedValue([undefined]);
    await renderFooters(deleteFn);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(screen.getByText('Delete entity?')).toBeInTheDocument();
    expect(
      screen.getByText('Are you sure you want to delete this entity? This action cannot be undone.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('accept-button')).toHaveTextContent('Delete');
    fireEvent.click(screen.getByTestId('cancel-button'));
    expect(screen.queryByTestId('accept-button')).not.toBeInTheDocument();
    expect(deleteFn).not.toHaveBeenCalled();
  });

  it('keeps confirmation per footer instance', async () => {
    await renderFooters(jest.fn().mockResolvedValue([undefined]));
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(screen.getAllByTestId('accept-button')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('cancel-button'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[1]);
    expect(screen.getAllByTestId('accept-button')).toHaveLength(1);
  });

  it('deletes, notifies, invalidates, records the atom, and navigates away', async () => {
    const deleteFn = jest.fn().mockResolvedValue([undefined]);
    await renderFooters(deleteFn);
    confirmDeletes(0);
    await waitFor(() => expect(deleteFn).toHaveBeenCalledWith(['s1']));
    expect(screen.getByTestId('notification-success')).toHaveTextContent('Entity deleted');
    expect(invalidateSpy).toHaveBeenCalledWith('s1');
    expect(screen.getByTestId('deleted-entity').textContent).toBe('s1');
    expect(mockNavigate).toHaveBeenCalledWith(-1);
    expect(screen.queryByTestId('accept-button')).not.toBeInTheDocument();
    expectButtons('Edit', false);
  });

  it('shares in-flight across twin hosts so overlapping delete cannot run', async () => {
    const { deleteFn, resolve } = deferredDelete();
    await renderFooters(deleteFn);
    confirmDeletes(0, 1);
    await waitFor(() => expect(deleteFn).toHaveBeenCalledTimes(1));
    expectFooterActions(true);
    await resolve();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(-1));
    expectButtons('Edit', false);
  });

  it('disables the modal while delete is in flight', async () => {
    let resolveDelete: (value: [undefined]) => void = () => undefined;
    const deleteFn = jest.fn(
      async () =>
        new Promise<[undefined]>(resolve => {
          resolveDelete = resolve;
        })
    );
    await renderFooters(deleteFn);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    fireEvent.click(screen.getByTestId('accept-button'));
    await waitFor(() => expect(deleteFn).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('accept-button')).toBeDisabled();
    expect(screen.getByTestId('cancel-button')).toBeDisabled();
    await act(async () => {
      resolveDelete([undefined]);
    });
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(-1));
  });

  it('notifies an error and stays on the page when delete fails', async () => {
    const deleteFn = jest
      .fn()
      .mockResolvedValue([
        undefined,
        new ApiError('failed', { kind: 'http', status: 500, detail: 'cannot delete' }),
      ]);
    await renderFooters(deleteFn);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    fireEvent.click(screen.getByTestId('accept-button'));
    await waitFor(() => {
      expect(screen.getByTestId('notification-error')).toHaveTextContent('An error occurred');
    });
    expect(screen.getByTestId('notification-error')).toHaveAttribute(
      'data-details',
      'cannot delete'
    );
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('accept-button')).toBeInTheDocument();
  });
});
