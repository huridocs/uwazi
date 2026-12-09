import React, { type ReactNode } from 'react';
import { t } from '#app/I18N/index.js';
import { DateRangePicker } from '#V2/Components/Forms/index.js';
import { fromPickerMs, toPickerMs } from './dateFacetBounds.js';
import { FacetCard } from './FacetCard.js';

type DateFacetProps = {
  title: ReactNode;
  name: string;
  from?: number;
  to?: number;
  onChange: (range: { from?: number; to?: number }) => void;
  open?: boolean;
  locale?: string;
  dateFormat?: string;
};

const DateFacet = ({
  title,
  name,
  from,
  to,
  onChange,
  open = true,
  locale = 'en',
  dateFormat = 'dd/MM/yyyy',
}: DateFacetProps) => (
  <FacetCard title={title} open={open} stacked>
    <div className="px-1" data-testid={`date-facet-${name}`}>
      <DateRangePicker
        hideLabel
        language={locale}
        dateFormat={dateFormat}
        labelToday={t('System', 'Today', null, false)}
        labelClear={t('System', 'Clear', null, false)}
        placeholderStart={t('System', 'From', null, false)}
        placeholderEnd={t('System', 'To', null, false)}
        from={toPickerMs(from)}
        to={toPickerMs(to)}
        className="relative z-20"
        inputClassName="text-xs"
        onFromDateSelected={timestamp => onChange({ from: fromPickerMs(timestamp, false), to })}
        onToDateSelected={timestamp => onChange({ from, to: fromPickerMs(timestamp, true) })}
        onClear={field => {
          if (field === 'from') {
            onChange({ from: undefined, to });
            return;
          }
          onChange({ from, to: undefined });
        }}
      />
    </div>
  </FacetCard>
);

export type { DateFacetProps };
export { DateFacet };
