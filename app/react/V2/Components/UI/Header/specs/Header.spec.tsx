/**
 * @jest-environment jsdom
 */
import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fromJS } from 'immutable';
import { defaultState, renderConnectedContainer } from '#app/utils/test/renderConnected.js';
import { ClientUserSchema } from '#app/apiResponseTypes.js';
import { settingsAtom, userAtom } from '#V2/atoms/index.js';
import { TestAtomStoreProvider } from '#V2/testing/TestAtomStoreProvider.js';
import { Header } from '../Header.js';

jest.mock('../useCompactBar', () => ({
  useCompactBar: jest.fn(() => ({ barRef: { current: null }, isMobile: false })),
}));

jest.mock('#app/App/SiteName.js', () => ({
  SiteName: () => <div data-testid="header-brand" />,
}));

jest.mock('../MenuLinks', () => ({
  MenuLinks: ({ align = 'start', size = 'regular' }: { align?: string; size?: string }) => (
    <nav
      aria-label="Primary"
      data-menu-align={align}
      data-menu-size={size}
      data-testid="menu-links"
    >
      Menu
    </nav>
  ),
}));

jest.mock('../LanguageDropdown', () => ({
  LanguageDropdown: () => <button type="button">EN</button>,
}));

jest.mock('#V2/Components/AIAssistant/AskBertButton', () => ({
  AskBertButton: () => <button type="button">Ask Bert</button>,
}));

jest.mock('../../Notifications/RequestStatus', () => ({
  RequestStatus: () => null,
}));

const { useCompactBar } = jest.requireMock('../useCompactBar');

const headerState = {
  ...defaultState,
  library: { search: {}, filters: fromJS({ properties: [] }) },
};

const signedInUser: ClientUserSchema = {
  _id: 'user-1',
  username: 'editor',
  role: 'editor',
  email: 'editor@example.com',
};

const renderHeader = ({
  compact,
  user,
  location,
  themeVars = {},
}: {
  compact: boolean;
  user?: ClientUserSchema;
  location?: string;
  themeVars?: Record<string, string | undefined>;
}) => {
  useCompactBar.mockReturnValue({ barRef: { current: null }, isMobile: compact });
  return renderConnectedContainer(
    <TestAtomStoreProvider
      initialValues={[
        ...(user ? ([[userAtom, user]] as const) : []),
        [
          settingsAtom,
          {
            links: [{ title: 'About', url: '/about', type: 'link' as const }],
            themeVars,
            themeCustomization: true,
          },
        ],
      ]}
    >
      <Header />
    </TestAtomStoreProvider>,
    () => headerState,
    'MemoryRouter',
    location ? [location] : undefined
  );
};

const optionsMenu = () => screen.getByRole('button', { name: 'Toggle options menu' }).parentElement;

const expectCompactMenuClosed = () => {
  const options = optionsMenu();
  const signIn = screen.getByRole('link', { name: 'Sign in' });
  expect(screen.getByRole('button', { name: 'Toggle navigation menu' })).toBeInTheDocument();
  expect(options).not.toContainElement(signIn);
  expect(screen.queryByRole('link', { name: 'Library' })).not.toBeInTheDocument();
  expect(options).not.toContainElement(screen.getByRole('button', { name: 'Ask Bert' }));
  return options;
};

const expectCompactMenuOpen = (options: HTMLElement | null) => {
  expect(options).toContainElement(screen.getByRole('menuitem', { name: 'Library' }));
  expect(options).not.toContainElement(screen.getByRole('link', { name: 'Sign in' }));
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
  expect(options).toContainElement(screen.getByRole('button', { name: 'EN' }));
  expect(options).not.toContainElement(screen.getByRole('button', { name: 'Ask Bert' }));
};

describe('Header utilities', () => {
  it('keeps secondary actions in the options menu on a compact bar', async () => {
    const user = userEvent.setup();
    renderHeader({ compact: true });
    const options = expectCompactMenuClosed();
    await user.click(screen.getByRole('button', { name: 'Toggle options menu' }));
    expectCompactMenuOpen(options);
  });

  it('puts the library icon on the bar when signed in', async () => {
    const user = userEvent.setup();
    renderHeader({ compact: true, user: signedInUser });
    const library = screen.getByRole('link', { name: 'Library' });
    expect(optionsMenu()).not.toContainElement(library);
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Toggle options menu' }));
    expect(optionsMenu()).not.toContainElement(library);
    expect(optionsMenu()).toContainElement(screen.getByRole('menuitem', { name: 'Settings' }));
  });

  it('shows library and sign in as chips with 14px icons on a wide bar', () => {
    renderHeader({ compact: false });
    const library = screen.getByRole('link', { name: 'Library' });
    const signIn = screen.getByRole('link', { name: 'Sign in' });
    expect(library.className).toContain(
      'header-bar-button flex items-center gap-1.5 rounded-md px-3 py-1 text-tab font-medium'
    );
    expect(library.querySelector('svg')).toHaveAttribute('data-icon', 'book-open');
    expect(library.querySelector('svg')).toHaveAttribute('width', '14');
    expect(signIn.querySelector('svg')).toHaveAttribute('data-icon', 'log-in');
    expect(signIn.querySelector('svg')).toHaveAttribute('width', '14');
  });

  it('marks sign in when the login route is current', () => {
    renderHeader({ compact: false, location: '/login' });
    expect(screen.getByRole('link', { name: 'Sign in' }).className).toContain(
      'header-bar-button-active'
    );
  });

  it('shows settings as a chip with a 14px icon when signed in', () => {
    renderHeader({ compact: false, user: signedInUser });
    const settings = screen.getByRole('link', { name: 'Settings' });
    expect(settings.className).toContain('px-3 py-1 text-tab font-medium');
    expect(settings.querySelector('svg')).toHaveAttribute('data-icon', 'settings');
    expect(settings.querySelector('svg')).toHaveAttribute('width', '14');
  });

  it('uses 14px icons on the compact bar', () => {
    renderHeader({ compact: true });
    expect(
      screen.getByRole('button', { name: 'Toggle navigation menu' }).querySelector('svg')
    ).toHaveAttribute('data-icon', 'menu');
    expect(
      screen.getByRole('button', { name: 'Toggle options menu' }).querySelector('svg')
    ).toHaveAttribute('data-icon', 'ellipsis-vertical');
    expect(screen.getByRole('link', { name: 'Sign in' }).querySelector('svg')).toHaveAttribute(
      'width',
      '14'
    );
  });

  it('shows language, library, and Ask Bert inline on a wide bar', () => {
    renderHeader({ compact: false });
    const tools = screen.getByTestId('header-tools');
    expect(screen.queryByRole('button', { name: 'Toggle options menu' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Toggle navigation menu' })
    ).not.toBeInTheDocument();
    expect(tools).toContainElement(screen.getByRole('button', { name: 'EN' }));
    expect(tools).toContainElement(screen.getByRole('link', { name: 'Library' }));
    expect(tools).toContainElement(screen.getByRole('button', { name: 'Ask Bert' }));
  });
});

describe('Header layout', () => {
  it('keeps menu links in Standard and paints Tall height via inline style', () => {
    renderHeader({ compact: false, themeVars: { __headerHeight: 'tall' } });
    expect(screen.getByTestId('menu-links')).toHaveAttribute('data-menu-align', 'start');
    expect(document.querySelector('header[data-uwazi-header]')).toHaveAttribute(
      'data-layout',
      'standard'
    );
    expect(document.querySelector('header style')?.textContent).toBe(
      ':root{--header-height:4.5rem}'
    );
  });

  it('centres menu links for Menu centred', () => {
    renderHeader({ compact: false, themeVars: { __headerLayout: 'menu-centred' } });
    expect(screen.getByTestId('menu-links')).toHaveAttribute('data-menu-align', 'center');
    expect(document.querySelector('header[data-uwazi-header]')).toHaveAttribute(
      'data-layout',
      'menu-centred'
    );
  });

  it('shrinks Compact and ignores a stored Tall height', () => {
    renderHeader({
      compact: false,
      themeVars: { __headerLayout: 'compact', __headerHeight: 'tall' },
    });
    expect(screen.getByTestId('menu-links')).toHaveAttribute('data-menu-size', 'small');
    expect(document.querySelector('header[data-uwazi-header]')).toHaveAttribute(
      'data-layout',
      'compact'
    );
    expect(document.querySelector('header style')?.textContent).toBe(
      ':root{--header-height:2.5rem}'
    );
  });

  it('forces Standard at default height on a compact phone bar', () => {
    renderHeader({
      compact: true,
      themeVars: { __headerLayout: 'menu-end', __headerHeight: 'extra-tall' },
    });
    expect(screen.queryByTestId('menu-links')).not.toBeInTheDocument();
    expect(document.querySelector('header[data-uwazi-header]')).toHaveAttribute(
      'data-layout',
      'standard'
    );
    expect(document.querySelector('header style')?.textContent).toBe(
      ':root{--header-height:3.25rem}'
    );
  });
});
