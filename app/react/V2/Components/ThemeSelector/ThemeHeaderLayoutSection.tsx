import React, { type CSSProperties, type ReactNode } from 'react';
import { CheckIcon } from '@heroicons/react/20/solid';
import { t, Translate } from '#app/I18N/index.js';
import { SegmentedControl } from '#V2/Components/UI/index.js';
import {
  HEADER_HEIGHTS,
  HEADER_LAYOUTS,
  headerHeightOf,
  headerLayoutOf,
  withHeaderHeight,
  withHeaderLayout,
  type HeaderHeight,
  type HeaderLayout,
} from '#V2/theme/headerLayout.js';
import type { ThemeVarsChange } from './themeTokenFocus.js';

type ThemeVars = Record<string, string | undefined>;

type HeaderLayoutColors = {
  bar: string;
  text: string;
  separator: string;
  page: string;
};

type ThemeHeaderLayoutSectionProps = {
  themeVars: ThemeVars;
  colors: HeaderLayoutColors;
  onChange: ThemeVarsChange;
};

const fillStyle = { backgroundColor: 'currentColor' };

const mark = (className: string, opacity?: string) => (
  <span
    className={`${className} shrink-0 rounded-[1px]${opacity ? ` ${opacity}` : ''}`}
    style={fillStyle}
  />
);

const linksMark = (small = false) => (
  <span className="flex shrink-0 items-center gap-[3px]">
    {[0, 1, 2, 3].map(i => (
      <span key={i} className="relative flex">
        {mark(`h-0.5 ${small ? 'w-1.5' : 'w-2'}`, i === 0 ? undefined : 'opacity-55')}
        {i === 0 ? <span className="absolute inset-x-0 top-[3px] h-px" style={fillStyle} /> : null}
      </span>
    ))}
  </span>
);

const utilitiesMark = () => (
  <span className="flex min-w-0 items-center justify-end gap-1">
    {mark('h-1.5 w-2.5', 'opacity-30')}
    {mark('h-1.5 w-2.5', 'opacity-30')}
    {mark('h-1.5 w-1.5', 'opacity-30')}
  </span>
);

const thumbFor = (id: HeaderLayout, colors: HeaderLayoutColors): ReactNode => {
  const bar: CSSProperties = {
    backgroundColor: colors.bar,
    color: colors.text,
    borderColor: colors.separator,
  };
  const row = 'relative flex items-center justify-between gap-1 border-b px-1.5';
  let body: ReactNode = null;
  if (id === 'standard') {
    body = (
      <span className={`${row} h-4`} style={bar}>
        <span className="flex min-w-0 items-center gap-1">
          {mark('h-1.5 w-5')}
          {linksMark()}
          {mark('h-1.5 w-4', 'opacity-50')}
        </span>
        {utilitiesMark()}
      </span>
    );
  } else if (id === 'menu-centred') {
    body = (
      <span className={`${row} h-4`} style={bar}>
        {mark('h-1.5 w-5')}
        <span className="absolute inset-0 flex items-center justify-center">{linksMark()}</span>
        {utilitiesMark()}
      </span>
    );
  } else if (id === 'menu-end') {
    body = (
      <span className={`${row} h-4`} style={bar}>
        {mark('h-1.5 w-5')}
        <span className="flex items-center gap-1.5">
          {linksMark()}
          {utilitiesMark()}
        </span>
      </span>
    );
  } else {
    body = (
      <span className={`${row} h-2.5`} style={bar}>
        <span className="flex items-center gap-1.5">
          {mark('h-1 w-4')}
          {linksMark(true)}
        </span>
        {utilitiesMark()}
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="flex h-14 flex-col overflow-hidden rounded-md border border-[color-mix(in_srgb,var(--color-theme-border-default)_70%,transparent)]"
      style={{ backgroundColor: colors.page }}
    >
      {body}
    </span>
  );
};

const ThemeHeaderLayoutSection = ({
  themeVars,
  colors,
  onChange,
}: ThemeHeaderLayoutSectionProps) => {
  const selected = headerLayoutOf(themeVars);
  const height = headerHeightOf(themeVars);
  const heightPx = HEADER_HEIGHTS.find(item => item.id === height)?.px ?? 52;

  return (
    <section className="min-w-0" data-part="header-layout">
      <label className="mb-1 block text-sm font-medium text-ink-secondary">
        <Translate>Header layout</Translate>
      </label>
      <p className="mb-3 text-xs text-ink-muted">
        <Translate>
          How the header arranges its items on desktops and tablets. Every layout keeps the
          collection menu (Settings › Menu) in the bar. Phones keep their own bar and list the menu
          in their menu sheet.
        </Translate>
      </p>
      <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {HEADER_LAYOUTS.map(layout => {
          const on = layout.id === selected;
          return (
            <li key={layout.id} className="flex min-w-0">
              <button
                type="button"
                aria-pressed={on}
                title={t('System', layout.description, null, false)}
                data-layout={layout.id}
                onClick={() => onChange(current => withHeaderLayout(current, layout.id))}
                className={`flex min-w-0 flex-1 flex-col gap-2 rounded-lg border p-2 text-left transition-colors ${
                  on
                    ? 'border-primary-600 bg-[color-mix(in_srgb,var(--color-theme-bg-muted)_55%,transparent)] ring-1 ring-primary-500/25'
                    : 'hover:border-gray-300'
                }`}
                style={{
                  borderColor: on
                    ? undefined
                    : 'color-mix(in srgb, var(--color-theme-border-default) 70%, transparent)',
                  color: 'var(--color-theme-text-primary)',
                }}
              >
                {thumbFor(layout.id, colors)}
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-medium leading-tight">
                    <Translate>{layout.label}</Translate>
                  </span>
                  <CheckIcon
                    className={`h-3.5 w-3.5 shrink-0 ${on ? 'text-ink' : 'invisible'}`}
                    aria-hidden
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div data-part="header-height" className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span id="header-height-label" className="text-xs font-medium text-ink-secondary">
          <Translate>Header height</Translate>
        </span>
        <SegmentedControl
          ariaLabel={t('System', 'Header height', null, false)}
          value={height}
          options={HEADER_HEIGHTS.map(item => ({
            id: item.id,
            label: <Translate>{item.label}</Translate>,
            title: t('System', item.label, null, false),
          }))}
          onChange={(id: HeaderHeight) => onChange(current => withHeaderHeight(current, id))}
          disabled={selected === 'compact'}
          showLabels="always"
          size="sm"
        />
        <p data-part="header-height-note" className="text-xs text-ink-tertiary" dir="auto">
          {selected === 'compact' ? (
            <Translate>Compact has its own height, 40 px.</Translate>
          ) : (
            <>
              {heightPx} <Translate>px bar. The logo and the controls keep their size.</Translate>
            </>
          )}
        </p>
      </div>
    </section>
  );
};

export { ThemeHeaderLayoutSection };
