import React, { useRef, type ReactNode } from 'react';
import { DateRangePicker } from '#V2/Components/Forms/index.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { useDatePickerChrome } from '#V2/Components/Forms/DatePicker/useDatePickerChrome.js';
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
  const chrome = useDatePickerChrome();
  const rangeRef = useRef({ from, to });
  rangeRef.current = { from, to };
  return (
    <FacetCard title={title} open={open} stacked>
      <div className="px-1" data-testid={`date-facet-${name}`}>
        <DateRangePicker
          hideLabel
          language={locale || chrome.language}
          dateFormat={dateFormat || chrome.dateFormat}
          labelToday={chrome.labelToday}
          labelClear={chrome.labelClear}
          from={toPickerMs(from)}
          to={toPickerMs(to)}
          className="relative z-20"
          onFromDateSelected={timestamp =>
            onChange({
              from: fromPickerMs(timestamp, false) ?? undefined,
              to: rangeRef.current.to,
            })
          }
          onToDateSelected={timestamp =>
            onChange({
              from: rangeRef.current.from,
              to: fromPickerMs(timestamp, true) ?? undefined,
            })
          }
          onClear={field => {
            const { from: currentFrom, to: currentTo } = rangeRef.current;
            if (field === 'from') {
              onChange({ from: undefined, to: currentTo });
              return;
            }
            onChange({ from: currentFrom, to: undefined });
          }}
        />
      </div>
    </FacetCard>
  );
};

export type { DateFacetProps };
export { DateFacet };
