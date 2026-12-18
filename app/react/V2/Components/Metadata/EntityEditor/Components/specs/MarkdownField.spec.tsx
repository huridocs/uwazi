/**
 * @jest-environment jsdom
 */
/* eslint-disable react/jsx-props-no-spreading */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { MarkdownField } from '../MarkdownField.js';

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

jest.mock('../EntityPdfFillField', () => {
  const actual =
    jest.requireActual<typeof import('../EntityPdfFillField.js')>('../EntityPdfFillField');
  return {
    ...actual,
    EntityPdfFillField: ({
      children,
      message,
    }: {
      children: (slot?: {
        overlay: React.ReactNode;
        onFocus: () => void;
        onClick: () => void;
      }) => React.ReactNode;
      message?: React.ReactNode;
    }) => (
      <div data-part="field">
        {children({
          overlay: <div data-testid="pdf-fill-overlay" />,
          onFocus: jest.fn(),
          onClick: jest.fn(),
        })}
        {message}
      </div>
    ),
  };
});

type FormValues = {
  metadata: { markdown: { value: string }[] };
};

const Harness = ({
  value = '',
  required,
  disabled,
}: {
  value?: string;
  required?: boolean;
  disabled?: boolean;
}) => {
  const form = useForm<FormValues>({
    defaultValues: { metadata: { markdown: [{ value }] } },
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(() => undefined)}>
        <MarkdownField<FormValues>
          context="Template"
          label="Markdown"
          field="metadata.markdown.0.value"
          registerOptions={required ? { required: true } : undefined}
          disabled={disabled}
          pdfFill={{ name: 'markdown', propertyId: 'p1', coerceType: 'text' }}
        />
        <button type="submit">save</button>
      </form>
    </FormProvider>
  );
};

const HELP_HREF = 'https://guides.github.com/features/mastering-markdown/';

describe('MarkdownField', () => {
  it('starts on Write with textarea, tabs, and pdf-fill overlay', () => {
    render(<Harness value="**hello**" />);

    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveAttribute('id', 'metadata.markdown.0.value');
    expect(textarea).toHaveAttribute('rows', '6');
    expect(textarea).toHaveValue('**hello**');
    expect(screen.getByTestId('pdf-fill-overlay')).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Markdown' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Edit' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.queryByTestId('markdown-preview')).not.toBeInTheDocument();
  });

  it('can be resized vertically', () => {
    render(<Harness value="**hello**" />);

    expect(screen.getByRole('textbox')).toHaveStyle({ resize: 'vertical' });
  });

  it('renders a help icon linking to the markdown guide', () => {
    render(<Harness value="**hello**" />);

    const help = screen.getByRole('link', { name: 'help' });
    expect(help).toHaveAttribute('href', HELP_HREF);
    expect(help).toHaveAttribute('target', '_blank');
    expect(help).toHaveAttribute('rel', 'noopener noreferrer');
    expect(help).toHaveAttribute('aria-label', 'help');
    expect(help).toHaveClass('ms-auto');
    expect(help.querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByText('help')).not.toBeInTheDocument();
    expect(screen.getByTestId('markdown-editor')).toContainElement(help);
  });

  it('previews with V2 Markdown inside the shell and hides pdf-fill overlay', () => {
    render(<Harness value="**hello**" />);

    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pdf-fill-overlay')).not.toBeInTheDocument();
    expect(screen.getByTestId('markdown-preview').querySelector('strong')).toHaveTextContent(
      'hello'
    );
    expect(screen.getByRole('tab', { name: 'Preview' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps an empty preview box', () => {
    render(<Harness value="" />);

    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(screen.getByTestId('markdown-preview')).toBeEmptyDOMElement();
  });

  it('returns to Write and keeps validation errors in Preview', async () => {
    render(<Harness required />);

    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    const message = await screen.findByText(/required/i);
    expect(message.closest('[data-field-message]')).toHaveClass(
      'min-h-4',
      'text-meta',
      'leading-4'
    );
    expect(message.closest('[data-part="field"]')?.lastElementChild).toBe(
      message.closest('[data-field-message]')
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByText(/required/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Edit' }));
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByText(/required/i)).toBeInTheDocument();
  });

  it('clears markdown to an empty value', () => {
    render(<Harness value="**hello**" />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('shows no clear control for empty markdown', () => {
    render(<Harness value="" />);

    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('shows no clear control when markdown is disabled', () => {
    render(<Harness value="**hello**" disabled />);

    expect(screen.getByRole('textbox')).toHaveValue('**hello**');
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });
});
