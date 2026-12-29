/**
 * @jest-environment jsdom
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { FormProvider, useForm } from 'react-hook-form';
import type { ClientLanguageSchema } from '#app/apiResponseTypes.js';
import { localeAtom, settingsAtom } from '#V2/atoms/index.js';
import { EMPTY_ICON } from '../IconField.js';
import { LinkField } from '../LinkField.js';
import type { EditEntityFormValues } from '../../functions/buildEditEntityDefaultValues.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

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

global.ResizeObserver = ResizeObserverMock;

const english: ClientLanguageSchema = { key: 'en', label: 'English', default: true };
const spanish: ClientLanguageSchema = { key: 'es', label: 'Spanish' };

const Harness = ({ url, languages }: { url: string; languages: ClientLanguageSchema[] }) => {
  const form = useForm<EditEntityFormValues>({
    mode: 'onTouched',
    defaultValues: {
      title: 'Hearing',
      template: 't1',
      showIcon: false,
      icon: EMPTY_ICON,
      metadata: { link: [{ value: { label: 'Docs', url } }] },
      translations: {},
      touchedTranslations: {},
    },
  });
  const store = createStore();
  store.set(settingsAtom, { languages });
  store.set(localeAtom, 'en');

  return (
    <Provider store={store}>
      <FormProvider
        watch={form.watch}
        getValues={form.getValues}
        getErrors={form.getErrors}
        getFieldState={form.getFieldState}
        setError={form.setError}
        clearErrors={form.clearErrors}
        setValue={form.setValue}
        setValues={form.setValues}
        trigger={form.trigger}
        formState={form.formState}
        resetField={form.resetField}
        reset={form.reset}
        resetDefaultValues={form.resetDefaultValues}
        handleSubmit={form.handleSubmit}
        unregister={form.unregister}
        control={form.control}
        register={form.register}
        setFocus={form.setFocus}
        subscribe={form.subscribe}
      >
        <LinkField<EditEntityFormValues>
          context="System"
          label="Link"
          field="metadata.link.0.value"
          translatableName="link"
        />
      </FormProvider>
    </Provider>
  );
};

describe('LinkField messages', () => {
  it('keeps the field name full size and the inner labels small', () => {
    render(<Harness url="https://en.example" languages={[english, spanish]} />);

    expect(screen.getByText('Link').closest('label')).toHaveClass('text-sm');
    expect(screen.getByText('Label').closest('label')).toHaveClass('text-xs');
    expect(screen.getByText('URL').closest('label')).toHaveClass('text-xs');
  });

  it('reserves the validation line when the language row is absent', async () => {
    render(<Harness url="not-a-url" languages={[english]} />);

    fireEvent.blur(screen.getByLabelText('URL'));
    const line = (await screen.findByText('Invalid URL')).closest('[data-field-message]');

    expect(line).toHaveClass('min-h-4', 'text-meta', 'leading-4', 'text-seal');
    expect(line?.parentElement?.lastElementChild).toBe(line);
  });

  it('keeps a language-row message in that row', async () => {
    render(<Harness url="not-a-url" languages={[english, spanish]} />);

    fireEvent.blur(screen.getByLabelText('URL'));
    const message = await screen.findByText('Invalid URL');

    expect(message.closest('.h-6')).toBeTruthy();
    expect(
      message.closest('[data-part="field"]')?.querySelector('[data-field-message]')
    ).toBeNull();
  });
});
