import React, { useMemo, type ReactNode } from 'react';
import { useAtomValue } from 'jotai';
import { ClientThesaurus, Template } from '#app/apiResponseTypes.js';
import { Translate } from '#app/I18N/index.js';
import type { LibraryAggregations } from '#shared/types/librarySearch.js';
import { UserRole } from '#shared/types/userSchema.js';
import { settingsAtom, userAtom } from '#V2/atoms/index.js';
import type { Chip } from './Components/ActiveFiltersSheet.js';
import { resolveFilterChipParts } from './filterChipLabel.js';
import { clearNumericRangeBound, isNumericRangeSlots } from './libraryRangeFilters.js';
import type { LibraryFiltersState } from './libraryUrlState.js';
import { libraryFiltersPatch } from './pruneLibraryFilters.js';
import { useLibraryUrlState } from './useLibraryUrlState.js';

const removeFilterValue = (
  filters: LibraryFiltersState,
  key: string,
  value: string
): LibraryFiltersState => {
  const next = { ...filters };
  const current = next[key] ?? [];
  next[key] = isNumericRangeSlots(current)
    ? clearNumericRangeBound(current, value)
    : current.filter(item => item !== value);
  if (!next[key]?.length) {
    delete next[key];
  }
  return next;
};

const translatedText = (text: string, context?: string) =>
  context ? <Translate context={context}>{text}</Translate> : <Translate>{text}</Translate>;

const chipLabel = (chip: {
  key: string;
  value: string;
  templates: Template[];
  aggregations: LibraryAggregations;
  thesauri: ClientThesaurus[];
  typeIds?: string[];
  dateFormat?: string;
}): ReactNode => {
  const parts = resolveFilterChipParts(chip.key, chip.value, {
    templates: chip.templates,
    aggregations: chip.aggregations,
    thesauri: chip.thesauri,
    typeIds: chip.typeIds,
    dateFormat: chip.dateFormat,
  });
  return (
    <>
      {translatedText(parts.propertyLabel, parts.propertyContext)}
      {': '}
      {parts.translateValue
        ? translatedText(parts.valueLabel, parts.valueContext)
        : parts.valueLabel}
    </>
  );
};

const useLibraryChips = ({
  urlState,
  aggregations,
  templates,
  thesauri,
  updateUrl,
}: {
  urlState: ReturnType<typeof useLibraryUrlState>['urlState'];
  aggregations: LibraryAggregations;
  templates: Template[];
  thesauri: ClientThesaurus[];
  updateUrl: ReturnType<typeof useLibraryUrlState>['updateUrl'];
}): Chip[] => {
  const applyPermissions = useAtomValue(userAtom)?.role === UserRole.ADMIN;
  const dateFormat = useAtomValue(settingsAtom).dateFormat || 'dd/MM/yyyy';
  return useMemo(() => {
    const items: Chip[] = [];
    Object.entries(urlState.filters).forEach(([key, values]) => {
      values.forEach(value => {
        if (value === '') {
          return;
        }
        items.push({
          key: `${key}:${value}`,
          label: chipLabel({
            key,
            value,
            templates,
            aggregations,
            thesauri,
            typeIds: urlState.filters.type,
            dateFormat,
          }),
          color:
            key === 'type' ? templates.find(template => template._id === value)?.color : undefined,
          onRemove: () => {
            updateUrl(
              libraryFiltersPatch(
                removeFilterValue(urlState.filters, key, value),
                urlState.andFilters,
                templates
              )
            );
          },
        });
      });
    });
    if (!applyPermissions) {
      return items;
    }
    urlState.permissionFilters.forEach(pick => {
      const key = pick.level === 'write' ? 'permissions.write' : 'permissions.read';
      items.push({
        key: `${key}:${pick.refId}`,
        label: chipLabel({
          key,
          value: pick.refId,
          templates,
          aggregations,
          thesauri,
          typeIds: urlState.filters.type,
          dateFormat,
        }),
        onRemove: () => {
          const next = urlState.permissionFilters.filter(
            item => item.level !== pick.level || item.refId !== pick.refId
          );
          updateUrl({ permissionFilters: next.length ? next : null, page: null });
        },
      });
    });
    return items;
  }, [aggregations, applyPermissions, dateFormat, templates, thesauri, updateUrl, urlState]);
};

export { useLibraryChips };
