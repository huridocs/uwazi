/* eslint-disable max-lines, max-statements */
import React, { useEffect, useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { Sidepanel } from '#V2/Components/UI/Sidepanel.js';
import { t, Translate } from '#app/I18N/index.js';
import { Button } from '#V2/Components/UI/Button.js';
import { ClientTemplateSchema, ClientProperty } from '#V2/shared/types.js';
import { propertyIcons } from '#V2/Components/UI/Icons.js';
import { useAtomValue } from 'jotai';
import type { PropertyConflict } from '#templates';
import { templatesAtom } from '#V2/atoms/index.js';
import {
  PropertyTypeField,
  LabelField,
  HideLabelField,
  RequiredField,
  ShowInCardsField,
  DefaultFilterField,
  PrioritySortingField,
  FilterField,
  StyleField,
  FullWidthField,
} from './fields/index.js';
import { ThesaurusField } from './fields/ThesaurusField.js';
import { RelationshipFields } from './fields/RelationshipFields.js';
import { MatchingPropertiesTable } from './MatchingPropertiesTable.js';
import { translationsKeys } from '../helpers.js';
import { propertyMatchingForForm } from '../propertyMatchingForForm.js';
import { PropertyRow } from '../types.js';
import { GeneratedIdField } from './fields/GeneratedIdField.js';

interface ConfigPropertyPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (propertyConfig: any) => void;
  template: ClientTemplateSchema;
  propertyToEdit?: PropertyRow;
}

const emptyProperty = {
  type: 'text',
  label: 'Text',
  noLabel: false,
  required: false,
  showInCard: false,
  filter: false,
  defaultfilter: false,
  prioritySorting: false,
  style: 'cover',
  fullWidth: false,
  content: undefined,
  relationType: undefined,
  inherit: undefined,
  generatedId: false,
};

const filterableTypes = [
  'text',
  'numeric',
  'select',
  'relationship',
  'multiselect',
  'date',
  'daterange',
  'multidate',
  'multidaterange',
  'markdown',
  'generatedid',
  'nested',
];

const prioritySortingTypes = ['text', 'numeric', 'select', 'date'];
const fullWidthTypes = ['image', 'preview', 'media'];

export const ConfigPropertyPanel: React.FC<ConfigPropertyPanelProps> = ({
  isOpen,
  onClose,
  onSubmit,
  template,
  propertyToEdit,
}) => {
  const templates = useAtomValue(templatesAtom);
  const [revealConflicts, setRevealConflicts] = useState(false);
  const form = useForm<ClientProperty>({
    defaultValues: propertyToEdit
      ? {
          type: propertyToEdit.type,
          label: propertyToEdit.label || '',
          noLabel: propertyToEdit.noLabel || false,
          required: propertyToEdit.required || false,
          showInCard: propertyToEdit.showInCard || false,
          filter: propertyToEdit.filter || false,
          defaultfilter: propertyToEdit.defaultfilter || false,
          prioritySorting: propertyToEdit.prioritySorting || false,
          style: propertyToEdit.style || 'cover',
          fullWidth: propertyToEdit.fullWidth || false,
          content: propertyToEdit.content || '',
          relationType: propertyToEdit.relationType || '',
          inherit: propertyToEdit.inherit,
          generatedId: propertyToEdit.generatedId || false,
        }
      : { ...emptyProperty },
  });

  const {
    handleSubmit,
    control,
    register,
    formState: { errors },
    watch,
    setValue,
    reset,
  } = form;

  const type = watch('type');
  const filter = watch('filter');
  const label = watch('label');
  const content = watch('content');
  const relationType = watch('relationType');
  const inherit = watch('inherit');
  const isCommonProperty = propertyToEdit?.isCommonProperty;
  const isTitleProperty = propertyToEdit?.name === 'title';

  const isSelectOrMultiselect = type === 'select' || type === 'multiselect';
  const isRelationship = type === 'relationship';

  // eslint-disable-next-line max-statements
  useEffect(() => {
    if (!propertyToEdit) {
      reset({ ...emptyProperty, type, label: type.charAt(0).toUpperCase() + type.slice(1) });
      if (type === 'relationship') {
        setValue('relationType', '');
        setValue('content', '');
      }
    }
    if (propertyToEdit) {
      reset(propertyToEdit);
    }
  }, [type, setValue, propertyToEdit, reset]);

  useEffect(() => {
    if (!isOpen) {
      reset(emptyProperty);
      setRevealConflicts(false);
    }
  }, [reset, isOpen]);

  useEffect(() => {
    if (!filter && !isCommonProperty) {
      setValue('defaultfilter', false);
      setValue('prioritySorting', false);
    }
  }, [filter, setValue, isCommonProperty]);

  const editingPropertyId =
    propertyToEdit?._id ??
    propertyToEdit?.rowId ??
    (propertyToEdit?.isCommonProperty ? propertyToEdit.name : undefined);
  const { duplicate, matches } = propertyMatchingForForm({
    candidate: {
      _id: editingPropertyId ?? 'candidate',
      label,
      name: '',
      type,
      content,
      relationType,
      inherit,
    },
    template,
    templates,
    editingPropertyId,
  });
  const conflictCodes = new Set(matches.flatMap(match => match.conflicts));
  const conflictShown = (code: PropertyConflict) => revealConflicts && conflictCodes.has(code);

  const submitForm = (data: ClientProperty) => {
    if (Object.keys(errors).length > 0 || duplicate !== undefined) {
      return;
    }

    if (conflictCodes.size > 0) {
      setRevealConflicts(true);
      return;
    }

    onSubmit(data);
    onClose();
  };

  return (
    <Sidepanel
      isOpen={isOpen}
      withOverlay
      size="large"
      title={
        <Translate className="uppercase">
          {propertyToEdit ? 'Edit property' : 'New property'}
        </Translate>
      }
      closeSidepanelFunction={onClose}
    >
      {/* eslint-disable-next-line react/jsx-props-no-spreading */}
      <FormProvider {...form}>
        <form onSubmit={handleSubmit(submitForm)} className="flex flex-col h-full">
          <Sidepanel.Body>
            <div className="flex flex-col gap-y-6">
              <div className="flex flex-col gap-4">
                {propertyToEdit ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-ink-secondary">
                      <Translate>Type</Translate>
                    </p>
                    <div
                      className={`flex w-full items-center gap-2 rounded-lg px-4 py-2 bg-(--color-theme-surface-muted) ${
                        conflictShown('type')
                          ? 'border border-(--color-theme-control-border-error)'
                          : ''
                      }`}
                    >
                      <span className="h-5 w-5 text-ink-muted">
                        {propertyIcons[type as keyof typeof propertyIcons]}
                      </span>
                      <span className="text-sm text-ink-secondary">
                        {t(
                          'System',
                          translationsKeys[type as keyof typeof translationsKeys] || type,
                          null,
                          false
                        )}
                      </span>
                    </div>
                  </div>
                ) : (
                  <PropertyTypeField control={control} hasErrors={conflictShown('type')} />
                )}
                <LabelField
                  register={register}
                  errors={errors}
                  duplicate={duplicate}
                  propertyToEdit={propertyToEdit}
                />
                {fullWidthTypes.includes(type) && <StyleField control={control} />}

                {isSelectOrMultiselect && (
                  <ThesaurusField control={control} hasErrors={conflictShown('content')} />
                )}
                {isRelationship && (
                  <RelationshipFields
                    control={control}
                    templateId={template._id}
                    fieldErrors={{
                      relationType: conflictShown('relationType'),
                      content: conflictShown('content'),
                      inheritType: conflictShown('inheritType'),
                    }}
                  />
                )}
                <div className="flex flex-col gap-2 mt-2">
                  {fullWidthTypes.includes(type) && <FullWidthField control={control} />}
                  {!isCommonProperty && <HideLabelField control={control} />}
                  {!isCommonProperty && <RequiredField control={control} />}
                  {!isCommonProperty && <ShowInCardsField control={control} />}
                  {!isCommonProperty && filterableTypes.includes(type) && (
                    <>
                      <FilterField control={control} />
                      {filter && (
                        <>
                          <DefaultFilterField control={control} />
                          {prioritySortingTypes.includes(type) && (
                            <PrioritySortingField control={control} />
                          )}
                        </>
                      )}
                    </>
                  )}
                  {isCommonProperty && <PrioritySortingField control={control} />}
                  {isCommonProperty && isTitleProperty && <GeneratedIdField control={control} />}
                </div>
              </div>
              {!isCommonProperty && (
                <MatchingPropertiesTable
                  label={label}
                  type={type}
                  template={template}
                  content={content}
                  relationType={relationType}
                  inherit={inherit}
                  _id={editingPropertyId}
                  revealConflicts={revealConflicts}
                />
              )}
            </div>
          </Sidepanel.Body>
          <Sidepanel.Footer className="flex justify-end gap-2 p-4 border-t">
            <Button type="button" variant="secondary" onClick={onClose}>
              <Translate>Cancel</Translate>
            </Button>
            <Button type="submit" variant="success" disabled={duplicate !== undefined}>
              <Translate>{propertyToEdit ? 'Save' : 'Add property'}</Translate>
            </Button>
          </Sidepanel.Footer>
        </form>
      </FormProvider>
    </Sidepanel>
  );
};
