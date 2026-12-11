/**
 * @jest-environment jsdom
 */
import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DEFAULT_DEBOUNCE_MS } from '#V2/CustomHooks/useDebouncedDraft.js';
import { MultiLanguageField } from '../MultiLanguageField.js';

jest.mock('#app/I18N/index.js', () => {
  const { applyTranslationParams } = jest.requireActual('#shared/translate.js');
  return {
    Translate: ({ children, params }: { children: string; params?: Record<string, unknown> }) => (
      <>{applyTranslationParams(children, params)}</>
    ),
    t: (_ctx: string, key: string, ...rest: unknown[]) =>
      applyTranslationParams(key, rest[3] as Record<string, unknown> | undefined),
  };
});

class ResizeObserverMock {
  callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe() {
    this.callback([], this);
  }

  unobserve() {
    this.callback([], this);
  }

  disconnect() {
    this.callback([], this);
  }
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

const Harness = ({
  onTranslate,
  initial = { en: 'Hearing', es: 'Audiencia', fr: '' },
  changeSource = false,
  serviceUnavailable = false,
}: {
  onTranslate?: (language: string) => Promise<string>;
  initial?: Record<string, string>;
  changeSource?: boolean;
  serviceUnavailable?: boolean;
}) => {
  const [values, setValues] = useState(initial);
  return (
    <>
      {changeSource ? (
        <button type="button" onClick={() => setValues(prev => ({ ...prev, en: 'Changed' }))}>
          change source
        </button>
      ) : null}
      <MultiLanguageField
        label="Title"
        idPrefix="title"
        languages={['en', 'es', 'fr']}
        current="en"
        values={values}
        onChange={(language, value) => setValues(prev => ({ ...prev, [language]: value }))}
        onTranslate={onTranslate}
        serviceUnavailable={serviceUnavailable}
      />
    </>
  );
};

const renderWithExtra = (
  onChange: (language: string, value: string) => void,
  onExtra: (language: string, value: string) => void
) =>
  render(
    <MultiLanguageField
      label="Link"
      idPrefix="link.label"
      languages={['en', 'es']}
      current="en"
      values={{ en: 'Docs', es: 'Documentos' }}
      onChange={onChange}
      onTranslate={jest.fn(async () => 'translated')}
      extra={{
        label: 'Link URL',
        idPrefix: 'link.url',
        values: { en: 'https://en.example', es: 'https://es.example' },
        onChange: onExtra,
      }}
    />
  );

describe('MultiLanguageField', () => {
  it('summarizes empty languages and fills only empties on auto-translate', async () => {
    const onTranslate = jest.fn(
      async (language: string) => `(AI translated) translated-${language}`
    );
    render(<Harness onTranslate={onTranslate} />);

    expect(screen.getByRole('button', { name: /Languages:/ })).toHaveAccessibleName(
      'Languages: 1 of 2 other languages empty'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Auto-translate' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Français title')).toHaveValue('(AI translated) translated-fr');
    });
    expect(onTranslate).toHaveBeenCalledTimes(1);
    expect(onTranslate).toHaveBeenCalledWith('fr', expect.any(AbortSignal));
    expect(screen.getByLabelText('Español title')).toHaveValue('Audiencia');
    expect(screen.getByText('Auto')).toBeInTheDocument();
    expect(screen.getByText('Auto').parentElement).toHaveClass('w-22');
  });

  it('hides auto-translate when the service is not provided', () => {
    render(<Harness />);
    expect(screen.queryByRole('button', { name: 'Auto-translate' })).not.toBeInTheDocument();
  });

  it('does not reserve a status column when auto-translate is off', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /Languages:/ }));
    expect(screen.queryByRole('button', { name: /Re-translate/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Auto')).not.toBeInTheDocument();
  });

  it('replaces existing translations on auto-translate', async () => {
    const onTranslate = jest.fn(async (language: string) => `translated-${language}`);
    render(
      <Harness
        onTranslate={onTranslate}
        initial={{ en: 'Hearing', es: 'Audiencia', fr: 'Audience' }}
      />
    );
    const button = screen.getByRole('button', { name: 'Auto-translate' });
    expect(button).not.toHaveAttribute('aria-disabled');
    fireEvent.click(button);
    await waitFor(() => {
      expect(screen.getByLabelText('Español title')).toHaveValue('translated-es');
    });
    expect(screen.getByLabelText('Français title')).toHaveValue('translated-fr');
    expect(onTranslate).toHaveBeenCalledTimes(2);
  });

  it('ignores a translation that finishes after the source text changed', async () => {
    let resolveFr: (value: string) => void = () => undefined;
    const onTranslate = jest.fn(
      async () =>
        new Promise<string>(resolve => {
          resolveFr = resolve;
        })
    );
    render(
      <Harness onTranslate={onTranslate} initial={{ en: 'Hearing', es: '', fr: '' }} changeSource />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Auto-translate' }));
    await waitFor(() => {
      expect(onTranslate).toHaveBeenCalled();
      expect(screen.getByLabelText('Français title')).toHaveClass('bg-carbon-tint');
      expect(screen.getByLabelText('Français title')).not.toHaveClass('bg-paper');
    });
    fireEvent.click(screen.getByRole('button', { name: 'change source' }));
    resolveFr('stale-fr');
    await waitFor(() => {
      expect(screen.getByLabelText('Français title')).toHaveValue('');
    });
    expect(screen.queryByText('Auto')).not.toBeInTheDocument();
  });

  it('commits a translation row after idle, not on each keystroke', () => {
    jest.useFakeTimers();
    const onChange = jest.fn();
    render(
      <MultiLanguageField
        label="Title"
        idPrefix="title"
        languages={['en', 'es']}
        current="en"
        values={{ en: 'Hearing', es: 'Audiencia' }}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Languages:/ }));
    fireEvent.change(screen.getByLabelText('Español title'), { target: { value: 'Hola' } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(DEFAULT_DEBOUNCE_MS);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('es', 'Hola');
    jest.useRealTimers();
  });

  it('flushes a translation row on blur', () => {
    const onChange = jest.fn();
    render(
      <MultiLanguageField
        label="Title"
        idPrefix="title"
        languages={['en', 'es']}
        current="en"
        values={{ en: 'Hearing', es: 'Audiencia' }}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Languages:/ }));
    const input = screen.getByLabelText('Español title');
    fireEvent.change(input, { target: { value: 'Hola' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith('es', 'Hola');
  });

  it('shows Auto from the row draft and hides it on edit', () => {
    render(
      <Harness
        onTranslate={jest.fn(async () => '(AI translated) Hola')}
        initial={{ en: 'Hearing', es: '(AI translated) Audiencia', fr: '' }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Languages:/ }));
    expect(screen.getByText('Auto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Re-translate Español/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Español title'), { target: { value: 'Audiencia' } });
    expect(screen.queryByText('Auto')).not.toBeInTheDocument();
  });

  it('edits an extra value in the same languages section', () => {
    const onChange = jest.fn();
    const onExtra = jest.fn();
    renderWithExtra(onChange, onExtra);
    expect(screen.getAllByRole('button', { name: /Languages:/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Languages:/ }));
    fireEvent.change(screen.getByLabelText('Español link url'), {
      target: { value: 'https://nuevo.example' },
    });
    fireEvent.blur(screen.getByLabelText('Español link url'));
    expect(onExtra).toHaveBeenCalledWith('es', 'https://nuevo.example');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: /Re-translate/ })).toHaveLength(1);
  });

  it('disables auto-translate and shows status when the service is unavailable', () => {
    render(<Harness onTranslate={jest.fn()} serviceUnavailable />);
    const button = screen.getByRole('button', { name: 'Auto-translate' });
    expect(button).toHaveAttribute('aria-disabled');
    expect(button).toHaveAttribute('title', 'Translation service is unavailable');
    expect(screen.getByRole('status')).toHaveTextContent('Translation service is unavailable');
  });
});
