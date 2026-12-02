/** @jest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { SearchTipsContent } from '../SearchTipsContent.js';

type PhraseBag = { phrases: Record<string, string> };

const isPhraseBag = (value: unknown): value is PhraseBag =>
  typeof value === 'object' &&
  value !== null &&
  'phrases' in value &&
  typeof value.phrases === 'object' &&
  value.phrases !== null;

jest.mock('#app/I18N/index.js', () => {
  const phrases: Record<string, string> = {};
  return {
    t: (_ctx: string, key: string) => phrases[key] ?? key,
    Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    phrases,
  };
});

const loaded: unknown = jest.requireMock('#app/I18N/index.js');
if (!isPhraseBag(loaded)) {
  throw new Error('missing phrases');
}
const { phrases } = loaded;

const NOTE_KEY =
  'On document text, * matches the stem and leaves out common words without quotes. A quoted word still matches variants.';

const clearPhrases = () => {
  Object.keys(phrases).forEach(key => {
    delete phrases[key];
  });
};

const expectStaticTips = () => {
  expect(
    screen.getByText('words that start with these letters, such as jurisdiction and jurists')
  ).toBeInTheDocument();
  expect(
    screen.getByText('words that end with these letters, such as England and Finland')
  ).toBeInTheDocument();
  expect(
    screen.getByText('words together and in that order, unlike without quotes')
  ).toBeInTheDocument();
};

describe('SearchTipsContent', () => {
  beforeEach(clearPhrases);

  it('refreshes the document-text note when translations change', () => {
    phrases[NOTE_KEY] = 'NOTE-A';
    const view = render(<SearchTipsContent onInsert={jest.fn()} />);
    expectStaticTips();
    expect(screen.getByText('NOTE-A')).toBeInTheDocument();
    expect(screen.getByText('*land').closest('span')).not.toHaveAttribute('dir', 'ltr');

    phrases[NOTE_KEY] = 'NOTE-B';
    view.rerender(<SearchTipsContent onInsert={jest.fn()} />);
    expect(screen.queryByText('NOTE-A')).not.toBeInTheDocument();
    expect(screen.getAllByText('NOTE-B')).toHaveLength(1);
  });
});
