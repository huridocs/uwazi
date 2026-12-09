/**
 * @jest-environment ./jestJsdomWithFetchEnvironment.cjs
 */
import React from 'react';
import { renderToString } from 'react-dom/server';
import { Provider } from 'jotai';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import { getStore } from '#shared/atomStore/index.js';
import { settingsAtom } from '#V2/atoms/index.js';
import { useLibraryUrlState } from '../useLibraryUrlState.js';

const ServerView = () => {
  const { urlState } = useLibraryUrlState();
  return <output>{urlState.view}</output>;
};

const routes = [
  {
    path: '/en/library',
    Component: () => (
      <NuqsAdapter>
        <ServerView />
      </NuqsAdapter>
    ),
  },
];

const renderServerLibrary = async (url: string) => {
  const { query } = createStaticHandler(routes);
  const context = await query(new Request(url));
  if (context instanceof Response) {
    throw new Error(`unexpected response ${context.status}`);
  }
  const router = createStaticRouter(routes, context);
  return renderToString(
    <Provider store={getStore()}>
      <StaticRouterProvider router={router} context={context} nonce="the-nonce" />
    </Provider>
  );
};

const renderWithoutLocation = async (url: string) => {
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: undefined });
  try {
    return await renderServerLibrary(url);
  } finally {
    if (location) {
      Object.defineProperty(globalThis, 'location', location);
    }
  }
};

describe('library default view on the server', () => {
  afterEach(() => {
    getStore().set(settingsAtom, { defaultLibraryView: 'cards' });
  });

  it('renders the saved map when the library URL has no view', async () => {
    getStore().set(settingsAtom, { defaultLibraryView: 'map' });
    const html = await renderWithoutLocation('http://localhost/en/library');
    expect(html).toContain('>map<');
  });

  it('renders cards when the URL asks for cards and the saved default is map', async () => {
    getStore().set(settingsAtom, { defaultLibraryView: 'map' });
    const html = await renderWithoutLocation('http://localhost/en/library?view=cards');
    expect(html).toContain('>cards<');
  });
});
