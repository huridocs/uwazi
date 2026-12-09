/* eslint-disable react/no-multi-comp */
import React, { useMemo, useRef } from 'react';
import { useAtomValue } from 'jotai';
import { InputField } from '#V2/Components/Forms/InputField.js';
import { Select } from '#V2/Components/Forms/Select.js';
import { MultiSelect } from '#V2/Components/Forms/MultiSelect.js';
import { DatePicker, DateRangePicker } from '#V2/Components/Forms/DatePicker/DatePicker.js';
import { fromPickerMs, toPickerMs } from '#V2/Components/Forms/DatePicker/datePickerBounds.js';
import { useDatePickerChrome } from '#V2/Components/Forms/DatePicker/useDatePickerChrome.js';
import { templatesAtom, thesauriAtom } from '#V2/atoms/index.js';
import type { DatavizFilter, DatavizSource } from '#V2/Dataviz/types/definition.js';
import { usesMultipleValues } from '#V2/Dataviz/utils/filterOperators.js';
import { t } from '#app/I18N/index.js';

type FilterValueInputProps = {
  filter: DatavizFilter;
  sources: DatavizSource[];
  onChange: (patch: Partial<DatavizFilter>) => void;
};

type Chrome = ReturnType<typeof useDatePickerChrome>;

const isDateLikePropertyType = (
  propertyType: DatavizFilter['propertyType']
): propertyType is 'date' | 'daterange' | 'multidate' | 'multidaterange' =>
  propertyType === 'date' ||
  propertyType === 'daterange' ||
  propertyType === 'multidate' ||
  propertyType === 'multidaterange';

const toSeconds = (value: string | number | undefined): number | null =>
  typeof value === 'number' ? value : null;

const DateBetweenInput = ({
  filter,
  chrome,
  onChange,
}: {
  filter: DatavizFilter;
  chrome: Chrome;
  onChange: FilterValueInputProps['onChange'];
}) => {
  const rangeRef = useRef({ from: filter.from, to: filter.to });
  rangeRef.current = { from: filter.from, to: filter.to };
  return (
    <DateRangePicker
      id={`filter-range-${filter.id}`}
      hideLabel
      language={chrome.language}
      dateFormat={chrome.dateFormat}
      labelToday={chrome.labelToday}
      labelClear={chrome.labelClear}
      from={toPickerMs(toSeconds(filter.from))}
      to={toPickerMs(toSeconds(filter.to))}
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
      onClear={bound => {
        const { from, to } = rangeRef.current;
        onChange(bound === 'from' ? { from: undefined, to } : { from, to: undefined });
      }}
    />
  );
};

const DateBoundInput = ({
  filter,
  chrome,
  onChange,
}: {
  filter: DatavizFilter;
  chrome: Chrome;
  onChange: FilterValueInputProps['onChange'];
}) => {
  const isFrom = filter.operator === 'gte';
  const bound = isFrom ? filter.from : filter.to;
  return (
    <DatePicker
      id={`filter-bound-${filter.id}`}
      hideLabel
      language={chrome.language}
      dateFormat={chrome.dateFormat}
      labelToday={chrome.labelToday}
      labelClear={chrome.labelClear}
      label={isFrom ? t('System', 'From', null, false) : t('System', 'To', null, false)}
      value={toPickerMs(toSeconds(bound))}
      clearFieldAction={
        typeof bound === 'number'
          ? () => onChange(isFrom ? { from: undefined } : { to: undefined })
          : undefined
      }
      onChange={timestamp => {
        const seconds = fromPickerMs(timestamp, !isFrom) ?? undefined;
        onChange(isFrom ? { from: seconds } : { to: seconds });
      }}
    />
  );
};

const NumericBetweenInput = ({
  filter,
  onChange,
}: {
  filter: DatavizFilter;
  onChange: FilterValueInputProps['onChange'];
}) => (
  <div className="flex gap-2">
    <InputField
      id={`filter-from-${filter.id}`}
      label={t('System', 'From', null, false)}
      type="number"
      value={filter.from ?? ''}
      onChange={e => onChange({ from: e.target.value })}
    />
    <InputField
      id={`filter-to-${filter.id}`}
      label={t('System', 'To', null, false)}
      type="number"
      value={filter.to ?? ''}
      onChange={e => onChange({ to: e.target.value })}
    />
  </div>
);

const ScalarBoundInput = ({
  filter,
  onChange,
}: {
  filter: DatavizFilter;
  onChange: FilterValueInputProps['onChange'];
}) => {
  const isFrom = filter.operator === 'gte';
  return (
    <InputField
      id={`filter-bound-${filter.id}`}
      label={isFrom ? 'From' : 'Up to'}
      type={filter.propertyType === 'numeric' ? 'number' : 'text'}
      value={isFrom ? (filter.from ?? '') : (filter.to ?? '')}
      onChange={e => onChange(isFrom ? { from: e.target.value } : { to: e.target.value })}
    />
  );
};

const useThesaurusOptions = (filter: DatavizFilter, sources: DatavizSource[]) => {
  const templates = useAtomValue(templatesAtom);
  const thesauri = useAtomValue(thesauriAtom);
  return useMemo(() => {
    const source = sources.find(s => s.alias === filter.sourceAlias) || sources[0];
    const template = templates.find(tmpl => tmpl._id === source?.templateId);
    const prop = template?.properties?.find(p => p.name === filter.property);
    if (!prop?.content) return [];
    const thesaurus = thesauri.find(th => th._id === prop.content);
    return (thesaurus?.values || [])
      .filter((v): v is typeof v & { id: string } => Boolean(v.id))
      .map(v => ({ value: v.id, label: v.label }));
  }, [filter.property, filter.sourceAlias, sources, templates, thesauri]);
};

const ThesaurusOrDefaultInput = ({
  filter,
  thesaurusOptions,
  onChange,
}: {
  filter: DatavizFilter;
  thesaurusOptions: { value: string; label: string }[];
  onChange: FilterValueInputProps['onChange'];
}) => {
  if (usesMultipleValues(filter.operator)) {
    return (
      <MultiSelect
        label="Values"
        value={(filter.values ?? []).filter((v): v is string => typeof v === 'string')}
        options={thesaurusOptions}
        onChange={values => onChange({ values })}
        canBeEmpty
        placeholder={t('System', 'Select values…', null, false)}
      />
    );
  }
  if (filter.operator === 'eq' || filter.operator === 'ne') {
    return (
      <Select
        id={`filter-value-${filter.id}`}
        label={t('System', 'Value', null, false)}
        value={String(filter.value || '')}
        options={[{ value: '', label: t('System', 'Select…', null, false) }, ...thesaurusOptions]}
        onChange={e => onChange({ value: e.target.value })}
      />
    );
  }
  return (
    <InputField
      id={`filter-value-${filter.id}`}
      label={t('System', 'Value', null, false)}
      type="text"
      value={String(filter.value ?? '')}
      onChange={e => onChange({ value: e.target.value })}
    />
  );
};

const FilterValueInput = ({ filter, sources, onChange }: FilterValueInputProps) => {
  const chrome = useDatePickerChrome();
  const thesaurusOptions = useThesaurusOptions(filter, sources);
  const dateLike = isDateLikePropertyType(filter.propertyType);

  if (filter.operator === 'between') {
    return dateLike ? (
      <DateBetweenInput filter={filter} chrome={chrome} onChange={onChange} />
    ) : (
      <NumericBetweenInput filter={filter} onChange={onChange} />
    );
  }
  if (filter.operator === 'gte' || filter.operator === 'lte') {
    return dateLike ? (
      <DateBoundInput filter={filter} chrome={chrome} onChange={onChange} />
    ) : (
      <ScalarBoundInput filter={filter} onChange={onChange} />
    );
  }
  if (filter.propertyType === 'select' || filter.propertyType === 'multiselect') {
    return (
      <ThesaurusOrDefaultInput
        filter={filter}
        thesaurusOptions={thesaurusOptions}
        onChange={onChange}
      />
    );
  }
  return (
    <InputField
      id={`filter-value-${filter.id}`}
      label={t('System', 'Value', null, false)}
      type={filter.propertyType === 'numeric' ? 'number' : 'text'}
      value={String(filter.value ?? '')}
      onChange={e => onChange({ value: e.target.value })}
    />
  );
};

export { FilterValueInput };
