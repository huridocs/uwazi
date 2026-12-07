/* eslint-disable react/jsx-props-no-spreading */
import React from 'react';
import { useNavigate, useRevalidator } from 'react-router';
import { SubmitHandler, UseFormReturn } from 'react-hook-form';
import { Row } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { t } from '#app/I18N/index.js';
import { ClientThesaurus } from '#app/apiResponseTypes.js';
import { useServices } from '#V2/services/index.js';
import { Table } from '#V2/Components/UI/index.js';
import { InputField } from '#V2/Components/Forms/index.js';
import { addSelection, sanitizeThesaurusValues } from './helpers.js';
import { columnsThesaurus, ThesaurusRow } from './components/TableComponents.js';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';

interface ThesaurusFormProps {
  thesaurus: ClientThesaurus;
  thesaurusValues: ThesaurusRow[];
  form: UseFormReturn<ClientThesaurus>;
  edit: (row: Row<TableFeatures, ThesaurusRow>) => void;
  setThesaurusValues: React.Dispatch<React.SetStateAction<ThesaurusRow[]>>;
  setSelectedThesaurusValue: React.Dispatch<React.SetStateAction<ThesaurusRow[]>>;
}

const ThesaurusForm = ({
  thesaurus,
  thesaurusValues,
  form,
  edit,
  setThesaurusValues,
  setSelectedThesaurusValue,
}: ThesaurusFormProps) => {
  const {
    register,
    setValue,
    watch,
    handleSubmit,
    formState: { errors },
  } = form;

  const name = watch('name');
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { thesauri: thesaurusService } = useServices();
  const { notify } = useRequestStatus();

  const handleRevalidate = async (savedThesaurus: ClientThesaurus) => {
    if (!thesaurus?._id) {
      await navigate(`../edit/${savedThesaurus._id}`, { replace: true });
    } else {
      await revalidator.revalidate();
    }
  };

  const saveThesaurus = async (data: ClientThesaurus) => {
    const thesaurusToUpdate = { ...data, values: sanitizeThesaurusValues(thesaurusValues) };
    const [savedThesaurus, error] = await thesaurusService.upsert(thesaurusToUpdate);

    if (error || !savedThesaurus) {
      notify('error', t('System', 'Error updating thesauri.', null, false));
      return;
    }

    setValue('_id', savedThesaurus._id);
    notify(
      'success',
      thesaurus
        ? t('System', 'Thesauri updated.', null, false)
        : t('System', 'Thesauri added.', null, false)
    );
    await handleRevalidate(savedThesaurus);
  };

  const formSubmit: SubmitHandler<ClientThesaurus> = async data => {
    await saveThesaurus(data);
  };

  return (
    <form onSubmit={handleSubmit(formSubmit)} id="edit-thesaurus">
      <div data-testid="thesauri" className="border rounded-md shadow-md border-border">
        <Table
          data={thesaurusValues}
          columns={columnsThesaurus({ edit }, thesaurus)}
          dnd={{ enable: true, disableEditingGroups: true }}
          enableSelections
          header={
            <InputField
              id="thesauri-name"
              placeholder={t('System', 'Thesauri name', null, false)}
              hasErrors={!!errors.name}
              className="grow"
              {...register('name', { required: true })}
              value={name ?? ''}
              clearFieldAction={() => {
                setValue('name', '', { shouldDirty: true });
              }}
            />
          }
          onSelect={({ selectedRows }) => {
            setSelectedThesaurusValue(() => {
              const selection: ThesaurusRow[] = [];
              thesaurusValues.forEach(item => {
                addSelection(selectedRows, selection)(item);
                item.subRows?.forEach(addSelection(selectedRows, selection));
              });
              return [...selection];
            });
          }}
          onSort={({ rows }) => {
            setThesaurusValues(rows);
          }}
        />
      </div>
    </form>
  );
};

export { ThesaurusForm };
