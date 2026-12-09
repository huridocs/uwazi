import React, { useRef, type ReactNode } from 'react';
import { DateRangePicker } from '#V2/Components/Forms/index.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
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
  locale,
  dateFormat,
}: DateFacetProps) => {
  const rangeRef = useRef({ from, to });
  rangeRef.current = { from, to };
  return (
    <FacetCard title={title} open={open} stacked>
      <div className="px-1" data-testid={`date-facet-${name}`}>
        <DateRangePicker
          hideLabel
          language={locale}
          dateFormat={dateFormat}
          from={toPickerMs(from)}
          to={toPickerMs(to)}
          className="relative z-20"
          onFromDateSelected={timestamp => {
            const next = {
              from: fromPickerMs(timestamp, false) ?? undefined,
              to: rangeRef.current.to,
            };
            rangeRef.current = next;
            onChange(next);
          }}
          onToDateSelected={timestamp => {
            const next = {
              from: rangeRef.current.from,
              to: fromPickerMs(timestamp, true) ?? undefined,
            };
            rangeRef.current = next;
            onChange(next);
          }}
          onClear={field => {
            const { from: currentFrom, to: currentTo } = rangeRef.current;
            const next =
              field === 'from'
                ? { from: undefined, to: currentTo }
                : { from: currentFrom, to: undefined };
            rangeRef.current = next;
            onChange(next);
          }}
        />
      </div>
    </FacetCard>
  );
};

export type { DateFacetProps };
export { DateFacet };
