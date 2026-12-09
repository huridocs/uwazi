import React, { type ReactNode } from 'react';
import { FacetCard } from './FacetCard.js';
import { t } from '#app/I18N/index.js';

type DateFacetProps = {
  title: ReactNode;
  name: string;
  from?: number;
  to?: number;
  onChange: (range: { from?: number; to?: number }) => void;
  open?: boolean;
};

const DATE_INPUT_CLASS =
  'h-8 min-w-0 flex-1 cursor-pointer rounded-md border border-border bg-warm px-2 text-xs font-medium text-ink-secondary placeholder:text-ink-muted transition-all focus:border-carbon/40 focus:outline-none focus:ring-2 focus:ring-carbon/20 [&::-webkit-calendar-picker-indicator]:cursor-pointer';

const toInputValue = (timestamp?: number) => {
  if (timestamp === undefined) {
    return '';
  }
  const date = new Date(timestamp * 1000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const fromInputValue = (value: string): number | undefined => {
  if (!value) {
    return undefined;
  }
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) {
    return undefined;
  }
  return Math.floor(Date.UTC(year, month - 1, day) / 1000);
};

const DateFacet = ({ title, name, from, to, onChange, open = true }: DateFacetProps) => (
  <FacetCard title={title} open={open} stacked>
    <div className="flex items-center gap-1.5 px-1">
      <input
        id={`facet-${name}-from`}
        type="date"
        value={toInputValue(from)}
        onChange={event => onChange({ from: fromInputValue(event.target.value), to })}
        aria-label={t('System', 'From date', null, false)}
        placeholder="dd/mm/yyyy"
        className={DATE_INPUT_CLASS}
      />
      <span className="shrink-0 text-xs text-ink-tertiary" aria-hidden>
        →
      </span>
      <input
        id={`facet-${name}-to`}
        type="date"
        value={toInputValue(to)}
        onChange={event => onChange({ from, to: fromInputValue(event.target.value) })}
        aria-label={t('System', 'To date', null, false)}
        placeholder="dd/mm/yyyy"
        className={DATE_INPUT_CLASS}
      />
    </div>
  </FacetCard>
);

export type { DateFacetProps };
export { DateFacet, fromInputValue, toInputValue };
