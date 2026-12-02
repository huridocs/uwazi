/** @jest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { UpdateEntityUrlOptions } from '../../../entityUrlState.js';
import { SEARCH_PARAM } from '../../../urlParams.js';
import { SearchTabFooter } from '../SearchTabFooter.js';

const mockUpdateEntityUrl: jest.Mock<(args: UpdateEntityUrlOptions) => void> = jest.fn();

jest.mock('#app/I18N/index.js', () => ({
  t: (_ctx: string, key: string) => key,
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('#V2/Routes/Entity/entityUrlState.js', () => ({
  useUpdateEntityUrl: () => mockUpdateEntityUrl,
}));

const openTips = async (user: UserEvent) => {
  await user.click(screen.getByRole('button', { name: 'Search tips' }));
  const dialog = screen.getByRole('dialog', { name: 'Search tips' });
  expect(dialog.parentElement).toHaveStyle({ width: '432px' });
  expect(
    screen.getByText('words that start with these letters, such as jurisdiction and jurists')
  ).toBeInTheDocument();
  expect(
    screen.getByText('words that end with these letters, such as England and Finland')
  ).toBeInTheDocument();
  expect(
    screen.getByText('words together and in that order, unlike without quotes')
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      'On document text, * matches the stem and leaves out common words without quotes. A quoted word still matches variants.'
    )
  ).toBeInTheDocument();
};

const insertedSearch = () => {
  const updateArg = mockUpdateEntityUrl.mock.calls[0]?.[0];
  if (!updateArg) {
    throw new Error('expected updateEntityUrl argument');
  }
  const params = new URLSearchParams();
  updateArg.hash?.(params);
  return params.get(SEARCH_PARAM);
};

describe('SearchTabFooter', () => {
  beforeEach(() => {
    mockUpdateEntityUrl.mockClear();
  });

  it('inserts tip example into SEARCH_PARAM and closes the tips panel', async () => {
    const user = userEvent.setup();
    render(
      <div className="tw-content">
        <SearchTabFooter />
      </div>
    );

    await openTips(user);
    await user.click(screen.getByRole('button', { name: 'Search: juris*' }));

    expect(mockUpdateEntityUrl).toHaveBeenCalledTimes(1);
    expect(insertedSearch()).toBe('juris*');
    expect(screen.queryByRole('dialog', { name: 'Search tips' })).not.toBeInTheDocument();
  });
});
