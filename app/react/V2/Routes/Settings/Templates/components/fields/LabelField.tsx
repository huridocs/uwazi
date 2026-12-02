import React from 'react';
import { FieldErrors, UseFormRegister } from 'react-hook-form';
import { InputField } from '#V2/Components/Forms/index.js';
import { t, Translate } from '#app/I18N/index.js';
import { ClientProperty } from '#V2/shared/types.js';
import type { PropertyConflict } from '#templates';
import type { PropertyMatchingForForm } from '../../propertyMatchingForForm.js';
import { PropertyRow } from '../../types.js';

const duplicateLabelMessage = 'A label like this already exists in this template';

export const LabelField = ({
  register,
  errors,
  duplicate,
  conflicts,
  type,
  propertyToEdit,
}: {
  register: UseFormRegister<ClientProperty>;
  errors: FieldErrors<ClientProperty>;
  duplicate: PropertyMatchingForForm['duplicate'];
  conflicts: PropertyConflict[];
  type: ClientProperty['type'];
  propertyToEdit?: PropertyRow;
}) => {
  const codes = new Set(conflicts);
  const showError = errors.label?.type === 'required' || duplicate !== undefined || codes.size > 0;
  const field = register('label', {
    validate: {
      required: (value: string) => Boolean(value) || 'This field is required',
      duplicateLabel: () => (duplicate === undefined ? true : duplicateLabelMessage),
    },
  });

  return (
    <InputField
      id="property-label"
      label={
        <div className="flex items-center gap-1">
          <Translate>Label</Translate>
          <span>*</span>
        </div>
      }
      placeholder={t('System', 'Text', null, false)}
      hasErrors={showError}
      disabled={propertyToEdit?.isCommonProperty && propertyToEdit.type === 'date'}
      errorMessage={
        showError ? (
          <>
            {errors.label?.type === 'required' && <Translate>This field is required</Translate>}
            {duplicate !== undefined && (
              <Translate>A label like this already exists in this template</Translate>
            )}
            {codes.has('type') && (
              <Translate>A property with this name has a different type</Translate>
            )}
            {codes.has('content') && type === 'relationship' && (
              <Translate>A property with this name links to a different template</Translate>
            )}
            {codes.has('content') && type !== 'relationship' && (
              <Translate>A property with this name uses a different thesaurus</Translate>
            )}
            {codes.has('inheritType') && (
              <Translate>A property with this name inherits a different type</Translate>
            )}
            {codes.has('relationType') && (
              <Translate>A property with this name uses a different relationship</Translate>
            )}
          </>
        ) : undefined
      }
      name={field.name}
      ref={field.ref}
      onChange={field.onChange}
      onBlur={field.onBlur}
    />
  );
};
