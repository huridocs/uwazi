/* eslint-disable react/no-multi-comp */
import React, { useCallback, useState } from 'react';
import {
  FieldValues,
  Path,
  RegisterOptions,
  useFormContext,
  useFormState,
  useWatch,
} from 'react-hook-form';
import { QuestionMarkCircleIcon } from '@heroicons/react/24/outline';
import { t, Translate } from '#app/I18N/index.js';
import { Textarea } from '#V2/Components/Forms/index.js';
import { Markdown } from '#V2/Components/Metadata/Components/Markdown.js';
import {
  EntityFieldError,
  EntityFieldLabel,
  getFieldErrorState,
  translationMessageSlot,
} from '../functions/fieldErrorState.js';
import {
  applyPdfFillFormValue,
  EntityPdfFillField,
  type PdfFillTarget,
} from './EntityPdfFillField.js';
import { EntityTranslationField } from './EntityTranslationField.js';
import { useEntityLanguageRow } from './useInstalledEntityLanguages.js';

type MarkdownFieldProps<TFormValues extends FieldValues = FieldValues> = {
  context: string;
  label: string;
  field: Path<TFormValues>;
  registerOptions?: RegisterOptions<TFormValues, Path<TFormValues>>;
  disabled?: boolean;
  pdfFill?: PdfFillTarget;
  translatableName?: string;
};

type MarkdownFieldMode = 'write' | 'preview';

const tabClass = (active: boolean) =>
  `border-b-2 px-3 py-2 text-xs font-medium ${
    active ? 'border-carbon text-ink' : 'border-transparent text-ink-muted'
  }`;

const MarkdownPreview = ({ field }: { field: string }) => {
  const value = String(useWatch({ name: field }) ?? '');
  return <Markdown values={[{ value }]} />;
};

const MarkdownField = <TFormValues extends FieldValues = FieldValues>({
  context,
  label,
  field,
  registerOptions,
  disabled,
  pdfFill,
  translatableName,
}: MarkdownFieldProps<TFormValues>) => {
  const { register, setValue, getFieldState, control } = useFormContext<TFormValues>();
  const formState = useFormState({ control, name: field, exact: true });
  const { showError, message } = getFieldErrorState(getFieldState(field, formState));
  const registration = register(field, registerOptions);
  const markdownValue = useWatch({ control, name: field });
  const [mode, setMode] = useState<MarkdownFieldMode>('write');
  const showLanguageRow = useEntityLanguageRow() && Boolean(translatableName);
  const onCurrentChange = useCallback(
    (value: string) => applyPdfFillFormValue({ setValue, field, value, shouldValidate: true }),
    [field, setValue]
  );
  const panelId = (panel: MarkdownFieldMode) => `${field}-panel-${panel}`;

  return (
    <EntityPdfFillField
      field={field}
      setValue={setValue}
      label={label}
      disabled={disabled}
      pdfFill={pdfFill}
      message={
        showLanguageRow ? null : <EntityFieldError showError={showError} message={message} />
      }
    >
      {slot => (
        <>
          <div className="flex min-h-4 items-center gap-2">
            <EntityFieldLabel
              htmlFor={field}
              context={context}
              label={label}
              required={Boolean(registerOptions?.required)}
              showError={showError}
            />
            {mode === 'write' ? slot?.labelAccessory : null}
          </div>
          <div
            data-testid="markdown-editor"
            className={`overflow-hidden rounded-lg border ${
              showError ? 'border-emphasis' : 'border-border'
            }`}
          >
            <div className="flex items-center border-b border-border">
              <div
                role="tablist"
                aria-label={t('System', 'Markdown', null, false)}
                className="flex"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'write'}
                  aria-controls={panelId('write')}
                  className={tabClass(mode === 'write')}
                  onClick={() => setMode('write')}
                >
                  <Translate>Edit</Translate>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'preview'}
                  aria-controls={panelId('preview')}
                  className={tabClass(mode === 'preview')}
                  onClick={() => setMode('preview')}
                >
                  <Translate>Preview</Translate>
                </button>
              </div>
              <a
                className="ms-auto me-2 shrink-0 rounded-full p-0.5 text-ink-muted transition-colors hover:text-ink"
                href="https://guides.github.com/features/mastering-markdown/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('System', 'help', null, false)}
              >
                <QuestionMarkCircleIcon className="h-3.5 w-3.5" aria-hidden />
              </a>
            </div>
            {mode === 'write' ? (
              <div id={panelId('write')} role="tabpanel">
                <Textarea
                  id={field}
                  hideLabel
                  disabled={disabled}
                  hasErrors={showError}
                  rows={6}
                  resize="vertical"
                  overlay={slot?.overlay}
                  latched={slot?.latched}
                  onClick={slot?.onClick}
                  onFocus={() => slot?.onFocus()}
                  className="gap-0 [&_textarea]:rounded-none [&_textarea]:border-0 [&_textarea]:focus:border-transparent [&_textarea]:focus:ring-0"
                  clearFieldAction={
                    !disabled && typeof markdownValue === 'string' && markdownValue !== ''
                      ? () =>
                          applyPdfFillFormValue({
                            setValue,
                            field,
                            value: '',
                            shouldValidate: true,
                          })
                      : undefined
                  }
                  // eslint-disable-next-line react/jsx-props-no-spreading
                  {...registration}
                  value={typeof markdownValue === 'string' ? markdownValue : ''}
                />
              </div>
            ) : (
              <div
                id={panelId('preview')}
                role="tabpanel"
                data-testid="markdown-preview"
                className="min-h-36 overflow-auto px-3 py-2 text-sm"
              >
                <MarkdownPreview field={String(field)} />
              </div>
            )}
          </div>
          {showLanguageRow && translatableName ? (
            <EntityTranslationField
              propertyName={translatableName}
              label={label}
              idPrefix={String(field)}
              onCurrentChange={onCurrentChange}
              messageSlot={translationMessageSlot(showError, message)}
              multiline
              disabled={disabled}
            />
          ) : null}
        </>
      )}
    </EntityPdfFillField>
  );
};

export { MarkdownField };
