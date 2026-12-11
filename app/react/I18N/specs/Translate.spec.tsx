/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { TestAtomStoreProvider } from '#V2/testing/index.js';
import { translationsAtom, inlineEditAtom, localeAtom } from '#V2/atoms/index.js';
import { Translate } from '../Translate.js';
import { translations } from './fixtures.js';

let initialValues: any[];

describe('Translate', () => {
  const renderWithAtoms = (props = {}) => {
    const { container, ...rest } = render(
      <TestAtomStoreProvider initialValues={initialValues}>
        <Translate {...props} />
      </TestAtomStoreProvider>
    );
    return { container, ...rest };
  };

  beforeEach(() => {
    initialValues = [
      [translationsAtom, translations],
      [localeAtom, 'es'],
      [inlineEditAtom, { inlineEdit: false, context: '', translationKey: '' }],
    ];
  });

  it('renders the translated text for the current locale and context', () => {
    const { getByText } = renderWithAtoms({
      context: 'System',
      translationKey: 'Search',
      children: 'Search',
    });
    expect(getByText('Buscar')).toBeInTheDocument();
  });

  it('falls back to children if translation is missing', () => {
    const { getByText } = renderWithAtoms({
      context: 'System',
      translationKey: 'NonexistentKey',
      children: 'Fallback',
    });
    expect(getByText('Fallback')).toBeInTheDocument();
  });

  it('interpolates {{params}} placeholders in the translated text', () => {
    const { getByText } = renderWithAtoms({
      context: 'System',
      translationKey: 'welcomeName',
      children: 'Hello {{name}}, welcome!',
      params: { name: 'Juan' },
    });
    expect(getByText('Hola Juan, bienvenido!')).toBeInTheDocument();
  });

  it('leaves missing {{params}} placeholders unchanged', () => {
    const { getByText } = renderWithAtoms({
      context: 'System',
      translationKey: 'welcomeName',
      children: 'Hello {{name}}, welcome!',
      params: {},
    });
    expect(getByText('Hola {{name}}, bienvenido!')).toBeInTheDocument();
  });

  it('should render children when translations atom is undefined', () => {
    initialValues = [
      [translationsAtom, undefined],
      [localeAtom, 'en'],
      [inlineEditAtom, { inlineEdit: false, context: '', translationKey: '' }],
    ];

    const { getByText } = renderWithAtoms({ children: 'Save' });
    expect(getByText('Save')).toBeInTheDocument();
  });

  it('renders multiple bold markdown segments on one line', () => {
    const { getByText, container } = renderWithAtoms({
      context: 'System',
      translationKey: 'multiBold',
      children: 'select **Edit**, then **Create relationship**.',
    });
    expect(getByText('Edit').tagName).toBe('STRONG');
    expect(getByText('Create relationship').tagName).toBe('STRONG');
    expect(container.querySelectorAll('strong')).toHaveLength(2);
    expect(container.textContent).toBe('select Edit, then Create relationship.');
  });

  it('renders italic markdown', () => {
    const { getByText } = renderWithAtoms({
      context: 'System',
      translationKey: 'italicTest',
      children: '*ItalicText*',
    });
    const el = getByText('ItalicText');
    expect(el.tagName).toBe('I');
  });

  it('renders multiple lines with <br />', () => {
    const { container } = renderWithAtoms({
      context: 'System',
      translationKey: 'multiline',
      children: 'Line1\nLine2',
    });
    // Check that both lines are present in the DOM
    expect(container.textContent).toContain('Line1');
    expect(container.textContent).toContain('Line2');
    expect(container.querySelectorAll('br').length).toBe(1);
  });

  it('applies truncation when truncate prop is set', () => {
    const { container } = renderWithAtoms({
      context: 'System',
      translationKey: 'long',
      children: 'This is a very long line that should be truncated',
      truncate: 10,
    });
    expect(container.querySelector('span span.pointer-events-auto')).toBeTruthy();
    expect(container.querySelector('span span.pointer-events-auto')?.textContent).toBe('...');
  });

  it('sets active class when inlineEdit is true', async () => {
    initialValues = [
      [translationsAtom, translations],
      [localeAtom, 'es'],
      [inlineEditAtom, { inlineEdit: true, context: 'System', translationKey: 'Search' }],
    ];
    const { container } = renderWithAtoms({
      context: 'System',
      translationKey: 'Search',
      children: 'Search',
    });

    await waitFor(() => {
      expect(container.querySelector('span')?.className).toContain('active');
    });
  });
});
