import React, { useCallback, type ChangeEvent } from 'react';
import { RotateCwStrokeIcon } from '#V2/Components/CustomIcons/index.js';
import { Translate, t } from '#app/I18N/index.js';
import { useDebouncedDraft } from '#V2/CustomHooks/useDebouncedDraft.js';
import { UwaziLoader } from '#V2/Components/UI/index.js';
import { isAiTranslated } from './aiTranslatedText.js';
import {
  languageDir,
  languageLabel,
  translationServiceUnavailable,
  writeSourceFirstHint,
} from './multiLanguageFieldHelpers.js';

type MultiLanguageFieldRowProps = {
  language: string;
  current: string;
  label: string;
  idPrefix: string;
  value: string;
  source?: string;
  busy?: boolean;
  multiline?: boolean;
  disabled: boolean;
  showRetranslate?: boolean;
  sideLabel?: string;
  serviceUnavailable?: boolean;
  onChange: (language: string, value: string) => void;
  onTranslate?: (language: string) => void;
};

const fieldClass = (busy: boolean, multiline: boolean) =>
  [
    'min-w-0 flex-1 rounded-md border border-border px-3 text-sm text-ink placeholder:text-ink-muted transition-shadow focus:border-carbon/40 focus:outline-none focus:ring-2 focus:ring-carbon/20',
    busy ? 'bg-carbon-tint' : 'bg-paper',
    multiline ? 'resize-y py-1' : 'h-8',
  ].join(' ');

const retranslateTitle = ({
  serviceUnavailable,
  source,
  language,
  current,
  label,
  value,
}: {
  serviceUnavailable: boolean;
  source: string;
  language: string;
  current: string;
  label: string;
  value: string;
}) => {
  if (serviceUnavailable) return translationServiceUnavailable();
  if (!source) return writeSourceFirstHint(current, label);
  return t(
    'System',
    value
      ? 'Re-translate {{language}} from {{source}} — replaces what is there'
      : 'Re-translate {{language}} from {{source}}',
    null,
    false,
    undefined,
    { language: languageLabel(language), source: languageLabel(current) }
  );
};

const MultiLanguageFieldRow = React.memo(
  ({
    language,
    current,
    label,
    idPrefix,
    value,
    source = '',
    busy = false,
    multiline = false,
    disabled,
    showRetranslate = false,
    sideLabel,
    serviceUnavailable = false,
    onChange,
    onTranslate = () => undefined,
  }: MultiLanguageFieldRowProps) => {
    const fieldId = `${idPrefix}-lang-${language}`;
    const commit = useCallback((next: string) => onChange(language, next), [language, onChange]);
    const { draft, setDraft, commitNow } = useDebouncedDraft(value, commit, {
      flushWhen: current,
    });
    const onInput = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDraft(event.target.value);
    };
    const placeholder = t('System', 'No {{language}} {{label}} yet', null, false, undefined, {
      language: languageLabel(language),
      label: label.toLowerCase(),
    });
    const ariaLabel = `${languageLabel(language)} ${label.toLowerCase()}`;
    const showAiTranslated = !busy && isAiTranslated(draft);
    const showStatus = busy || showAiTranslated || showRetranslate;

    return (
      <div className="flex items-start gap-2">
        <label
          htmlFor={fieldId}
          dir={languageDir(language)}
          className="flex h-8 w-18 shrink-0 items-center truncate text-meta font-medium text-ink-tertiary"
        >
          {sideLabel ?? languageLabel(language)}
        </label>
        {multiline ? (
          <textarea
            id={fieldId}
            dir={languageDir(language)}
            value={draft}
            disabled={disabled}
            onChange={onInput}
            onBlur={() => commitNow(draft)}
            placeholder={placeholder}
            aria-label={ariaLabel}
            rows={3}
            className={fieldClass(busy, true)}
          />
        ) : (
          <input
            id={fieldId}
            type="text"
            dir={languageDir(language)}
            value={draft}
            disabled={disabled}
            onChange={onInput}
            onBlur={() => commitNow(draft)}
            placeholder={placeholder}
            aria-label={ariaLabel}
            className={fieldClass(busy, false)}
          />
        )}
        {showStatus ? (
          <div className="flex h-8 w-22 shrink-0 items-center justify-end gap-1">
            {busy ? (
              <span className="inline-flex items-center gap-1 text-meta text-ink-tertiary">
                <UwaziLoader size="xs" color="carbon" animate />
                <span aria-live="polite">
                  <Translate>Translating</Translate>
                </span>
              </span>
            ) : (
              <>
                {showAiTranslated ? (
                  <span className="inline-flex h-4 items-center rounded-md bg-carbon-tint px-1.5 text-meta leading-none text-carbon">
                    <Translate>Auto</Translate>
                  </span>
                ) : null}
                {showRetranslate ? (
                  <button
                    type="button"
                    onClick={
                      !source || disabled || serviceUnavailable
                        ? undefined
                        : () => onTranslate(language)
                    }
                    aria-disabled={!source || disabled || serviceUnavailable || undefined}
                    title={retranslateTitle({
                      serviceUnavailable,
                      source,
                      language,
                      current,
                      label,
                      value: draft,
                    })}
                    aria-label={t(
                      'System',
                      'Re-translate {{language}} {{label}}',
                      null,
                      false,
                      undefined,
                      { language: languageLabel(language), label: label.toLowerCase() }
                    )}
                    className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-carbon/40 ${
                      source && !disabled && !serviceUnavailable
                        ? 'cursor-pointer text-ink-muted hover:bg-warm hover:text-ink'
                        : 'cursor-default text-ink-muted/50'
                    }`}
                  >
                    <RotateCwStrokeIcon className="h-micro w-micro" aria-hidden />
                  </button>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </div>
    );
  }
);

export { MultiLanguageFieldRow };
