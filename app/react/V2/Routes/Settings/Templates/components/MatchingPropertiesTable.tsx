import React, { useMemo } from 'react';
import { useAtomValue } from 'jotai';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { templatesAtom, thesauriAtom, relationshipTypesAtom } from '#V2/atoms/index.js';
import { Table } from '#V2/Components/UI/index.js';
import { propertyIconsSmall } from '#V2/Components/UI/Icons.js';
import { Translate, t } from '#app/I18N/index.js';
import type { PropertyConflict } from '#templates';
import { PropertyTypeSchema } from '#shared/types/commonTypes.js';
import { ClientProperty, ClientTemplateSchema } from '#V2/shared/types.js';
import type { ClientRelationshipType, ClientThesaurus } from '#app/apiResponseTypes.js';
import { translationsKeys } from '../helpers.js';
import { propertyMatchingForForm } from '../propertyMatchingForForm.js';

type MatchingPropRow = {
  templateId: string;
  templateName: string;
  type: PropertyTypeSchema;
  rowId: string;
  content?: string;
  relationType?: string;
  inherit?: ClientProperty['inherit'];
  conflicts: PropertyConflict[];
};

type MatchingTableProps = {
  label: string;
  _id?: string;
  type: PropertyTypeSchema;
  template: ClientTemplateSchema;
  content?: string;
  relationType?: string;
  inherit?: ClientProperty['inherit'];
  revealConflicts?: boolean;
};

type MatchingLookups = {
  thesauri: ClientThesaurus[];
  templates: ClientTemplateSchema[];
  relationshipTypes: ClientRelationshipType[];
  currentTemplateId: string;
};

const columnHelper = createColumnHelper<TableFeatures, MatchingPropRow>();

const conflictClass = (conflicts: PropertyConflict[], code: PropertyConflict) =>
  conflicts.includes(code) ? 'text-error-600' : '';

const hasKey = <T extends object>(record: T, key: string): key is keyof T & string => key in record;

const typeLabel = (type: string) =>
  t('System', hasKey(translationsKeys, type) ? translationsKeys[type] : type, null, false);

const typeIcon = (type: string) =>
  hasKey(propertyIconsSmall, type) ? propertyIconsSmall[type] : null;

const templateNameCell =
  (currentTemplateId: string) => (cell: CellContext<TableFeatures, MatchingPropRow, string>) => {
    const { templateId, templateName } = cell.row.original;
    const suffix =
      currentTemplateId === templateId ? ` (${t('System', 'this template', null, false)})` : '';

    return (
      <div className="flex items-center gap-2">
        <Translate context={templateId} truncate={30}>
          {templateName}
        </Translate>
        {suffix}
      </div>
    );
  };

const typeCell = (cell: CellContext<TableFeatures, MatchingPropRow, PropertyTypeSchema>) => {
  const value = cell.getValue();

  return (
    <span
      className={`flex items-center gap-2 ${conflictClass(cell.row.original.conflicts, 'type')}`}
    >
      {typeIcon(value)}
      {typeLabel(value)}
    </span>
  );
};

const thesauriCell =
  (thesauri: ClientThesaurus[]) =>
  (cell: CellContext<TableFeatures, MatchingPropRow, string | undefined>) => {
    const value = cell.getValue();
    const name = thesauri.find(item => item._id === value)?.name ?? value;

    return (
      <span className={conflictClass(cell.row.original.conflicts, 'content')}>
        {name || <Translate>No type</Translate>}
      </span>
    );
  };

const entitiesCell =
  (templates: ClientTemplateSchema[]) =>
  (cell: CellContext<TableFeatures, MatchingPropRow, string | undefined>) => {
    const value = cell.getValue();
    const foundTemplate = templates.find(template => template._id === value);
    const displayValue = foundTemplate ? (
      <Translate context={foundTemplate._id} truncate={30}>
        {foundTemplate.name}
      </Translate>
    ) : (
      <Translate>Any entity</Translate>
    );

    return (
      <span className={conflictClass(cell.row.original.conflicts, 'content')}>{displayValue}</span>
    );
  };

const relationTypeCell =
  (relationshipTypes: ClientRelationshipType[]) =>
  (cell: CellContext<TableFeatures, MatchingPropRow, string | undefined>) => {
    const name = relationshipTypes.find(item => item._id === cell.getValue())?.name;

    return (
      <span className={conflictClass(cell.row.original.conflicts, 'relationType')}>
        {name || <Translate>No type</Translate>}
      </span>
    );
  };

const inheritTypeCell = (
  cell: CellContext<TableFeatures, MatchingPropRow, MatchingPropRow['inherit']>
) => {
  const inheritType = cell.getValue()?.type;

  return (
    <span
      className={`flex items-center gap-2 ${conflictClass(cell.row.original.conflicts, 'inheritType')}`}
    >
      {inheritType ? typeIcon(inheritType) : null}
      {inheritType ? typeLabel(inheritType) : <Translate>No type</Translate>}
    </span>
  );
};

const columnsFor = (type: PropertyTypeSchema, lookups: MatchingLookups) => {
  const templateColumn = columnHelper.accessor('templateName', {
    id: 'templateName',
    header: () => <Translate>Template</Translate>,
    cell: templateNameCell(lookups.currentTemplateId),
    enableSorting: false,
  });
  const typeColumn = columnHelper.accessor('type', {
    id: 'type',
    header: () => <Translate>Type</Translate>,
    cell: typeCell,
    enableSorting: false,
  });
  const base = [templateColumn, typeColumn];

  if (type === 'select' || type === 'multiselect') {
    return [
      ...base,
      columnHelper.accessor('content', {
        id: 'thesauriOrRelationship',
        header: () => <Translate>Thesauri</Translate>,
        cell: thesauriCell(lookups.thesauri),
        enableSorting: false,
      }),
    ];
  }

  if (type === 'relationship') {
    return [
      ...base,
      columnHelper.accessor('relationType', {
        id: 'relationType',
        header: () => <Translate>Relation type</Translate>,
        cell: relationTypeCell(lookups.relationshipTypes),
        enableSorting: false,
      }),
      columnHelper.accessor('content', {
        id: 'entities',
        header: () => <Translate>Entities</Translate>,
        cell: entitiesCell(lookups.templates),
        enableSorting: false,
      }),
      columnHelper.accessor('inherit', {
        id: 'inheritType',
        header: () => <Translate>Inherit type</Translate>,
        cell: inheritTypeCell,
        enableSorting: false,
      }),
    ];
  }

  return base;
};

const rowsFor = (
  { label, _id, type, template, content, relationType, inherit }: MatchingTableProps,
  templates: ClientTemplateSchema[]
): MatchingPropRow[] => {
  const { matches } = propertyMatchingForForm({
    candidate: {
      _id: _id ?? 'candidate',
      label,
      name: '',
      type,
      content,
      relationType,
      inherit,
    },
    template,
    templates,
    editingPropertyId: _id,
  });

  const current: MatchingPropRow = {
    templateId: template._id,
    templateName: template.name,
    type,
    rowId: `${template._id}-current`,
    content,
    relationType,
    inherit,
    conflicts: [],
  };

  return [
    current,
    ...matches.map(match => {
      const property = templates
        .find(item => item._id === match.templateId)
        ?.properties?.find(item => item._id === match.propertyId);

      return {
        templateId: match.templateId,
        templateName: match.templateName,
        type: match.type,
        rowId: `${match.templateId}-${match.propertyId ?? match.label}`,
        content: property?.content,
        relationType: property?.relationType,
        inherit: property?.inherit,
        conflicts: match.conflicts,
      };
    }),
  ];
};

const MatchingPropertiesTable = ({
  label,
  _id,
  type,
  template,
  content,
  relationType,
  inherit,
  revealConflicts = true,
}: MatchingTableProps) => {
  const templates = useAtomValue(templatesAtom);
  const thesauri = useAtomValue(thesauriAtom);
  const relationshipTypes = useAtomValue(relationshipTypesAtom);
  const rows = useMemo(() => {
    const built = rowsFor(
      { label, _id, type, template, content, relationType, inherit },
      templates
    );
    return revealConflicts ? built : built.map(row => ({ ...row, conflicts: [] }));
  }, [label, _id, type, template, content, relationType, inherit, templates, revealConflicts]);
  const columns = columnsFor(type, {
    thesauri,
    templates,
    relationshipTypes,
    currentTemplateId: template._id,
  });

  return (
    <>
      <h3 className="mb-2 text-sm font-semibold text-ink-secondary">
        <Translate>same property name</Translate>
      </h3>
      <div className="mt-4">
        <Table columns={columns} data={rows} />
      </div>
    </>
  );
};

export { MatchingPropertiesTable };
