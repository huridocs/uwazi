/* eslint-disable react/jsx-props-no-spreading */
import React, { useCallback, useMemo, useState } from 'react';
import { Location, useBlocker, useLoaderData, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { useAtomValue } from 'jotai';
import { Row } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import isEmpty from 'lodash/isEmpty.js';
import { t, Translate } from '#app/I18N/index.js';
import { ClientThesaurus } from '#app/apiResponseTypes.js';
import { SettingsContent } from '#V2/Components/Layouts/SettingsContent.js';
import { Button, ConfirmNavigationModal } from '#V2/Components/UI/index.js';
import { templatesAtom } from '#app/V2/atoms/index.js';
import { PropertySchema } from '#shared/types/commonTypes.js';
import {
  addGroupSubmit,
  addItemSubmit,
  compareThesaurus,
  emptyThesaurus,
  removeItem,
  sanitizeThesaurusValues,
  sortValues,
  thesaurusAsRow,
} from './helpers.js';
import type { ConfirmationCallback } from './helpers.js';
import {
  DeletionModal,
  GroupForm,
  ThesaurusValueForm,
  ThesaurusActions,
} from './components/index.js';
import type { ThesaurusRow } from './components/index.js';
import { ThesaurusForm } from './ThesaurusForm.js';
import { ImportButton } from './components/ImportButton.js';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';

const EditThesaurus = () => {
  const navigate = useNavigate();
  const thesaurus = useLoaderData() as ClientThesaurus;
  const templates = useAtomValue(templatesAtom);
  const [showNavigationModal, setShowNavigationModal] = useState(false);
  const [groupFormValues, setGroupFormValues] = useState<ThesaurusRow>();
  const [itemFormValues, setItemFormValues] = useState<ThesaurusRow[]>([]);
  const [showThesauriValueFormSidepanel, setShowThesauriValueFormSidepanel] = useState(false);
  const [showThesauriGroupFormSidepanel, setShowThesauriGroupFormSidepanel] = useState(false);
  const [selectedThesaurusValue, setSelectedThesaurusValue] = useState<ThesaurusRow[]>([]);
  const [thesaurusValues, setThesaurusValues] = useState<ThesaurusRow[]>([]);
  const [warnAboutUse, setWarnAboutUse] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [confirmCallback, setConfirmCallback] = useState<ConfirmationCallback>();
  const { notify } = useRequestStatus();

  useMemo(() => {
    const currentThesaurus = thesaurus || { values: [] };
    setWarnAboutUse(
      templates.find(templateItem =>
        (templateItem.properties || []).some(
          (property: PropertySchema) => property.content === currentThesaurus._id
        )
      ) !== undefined
    );
    setThesaurusValues(currentThesaurus.values.map(thesaurusAsRow));
  }, [templates, thesaurus]);

  const form = useForm<ClientThesaurus>({ defaultValues: thesaurus, mode: 'onSubmit' });
  const { watch, getValues, setValue } = form;

  const getCurrentStatus = useCallback(
    () => ({ ...getValues(), values: sanitizeThesaurusValues(thesaurusValues) }),
    [getValues, thesaurusValues]
  );

  const checkPendingChanges = useCallback(
    (nextLocation?: Location<any> | undefined) =>
      !nextLocation?.pathname.includes('edit') && compareThesaurus(thesaurus, getCurrentStatus()),
    [getCurrentStatus, thesaurus]
  );

  const blocker = useBlocker(({ nextLocation }) => checkPendingChanges(nextLocation));

  useMemo(() => {
    if (blocker.state === 'blocked') {
      setShowNavigationModal(true);
    }
  }, [blocker, setShowNavigationModal]);

  const addItem = () => {
    setItemFormValues([]);
    setShowThesauriValueFormSidepanel(true);
  };
  const addGroup = () => {
    setGroupFormValues(emptyThesaurus());
    setShowThesauriGroupFormSidepanel(true);
  };
  const editGroup = (row: Row<TableFeatures, ThesaurusRow>) => {
    setGroupFormValues(row.original);
    setShowThesauriGroupFormSidepanel(true);
  };
  const editValue = (row: Row<TableFeatures, ThesaurusRow>) => {
    setItemFormValues([{ ...row.original, groupId: row.getParentRow()?.original.rowId }]);
    setShowThesauriValueFormSidepanel(true);
  };

  const edit = (row: Row<TableFeatures, ThesaurusRow>) =>
    row.original.subRows ? editGroup(row) : editValue(row);

  const proceedDeletion = () => {
    setThesaurusValues(prev => {
      selectedThesaurusValue.forEach(deletedItem => {
        removeItem(prev, deletedItem);
      });
      return [...prev];
    });
    setSelectedThesaurusValue([]);
  };
  const deleteSelected = () => {
    if (!warnAboutUse || !selectedThesaurusValue[0].id) {
      proceedDeletion();
    } else {
      setConfirmCallback({ callback: proceedDeletion });
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto" data-testid="settings-thesauri">
      <SettingsContent className="flex flex-col h-full">
        <SettingsContent.Header
          path={new Map([['Thesauri', '/settings/thesauri']])}
          title={watch('name')}
        />
        <SettingsContent.Body>
          <ThesaurusForm
            thesaurus={thesaurus}
            edit={edit}
            form={form}
            thesaurusValues={thesaurusValues}
            setThesaurusValues={setThesaurusValues}
            setSelectedThesaurusValue={setSelectedThesaurusValue}
          />
        </SettingsContent.Body>
        <SettingsContent.Footer className="bottom-0" highlighted={!isEmpty(selectedThesaurusValue)}>
          {!isEmpty(selectedThesaurusValue) && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={deleteSelected}
                variant="danger"
                data-testid="thesauri-remove-button"
              >
                <Translate>Remove</Translate>
              </Button>
              <Translate
                params={{
                  selected: selectedThesaurusValue.length,
                  total: thesaurusValues.length,
                }}
              >
                {'Selected {{selected}} of {{total}}'}
              </Translate>
            </div>
          )}
          {selectedThesaurusValue.length === 0 && (
            <div className="flex justify-between w-full">
              <div className="flex gap-2">
                <Button onClick={addItem}>
                  <Translate>Add item</Translate>
                </Button>
                <Button variant="ghost" onClick={addGroup}>
                  <Translate>Add group</Translate>
                </Button>
                <Button variant="ghost" onClick={sortValues(thesaurusValues, setThesaurusValues)}>
                  <Translate>Sort</Translate>
                </Button>
                <ImportButton
                  onClick={() => {
                    setIsImporting(true);
                  }}
                  disabled={isEmpty(getValues().name)}
                  getThesaurus={getCurrentStatus}
                  onSuccess={async (savedThesaurus: ClientThesaurus) => {
                    setValue('_id', savedThesaurus._id);
                    notify('success', t('System', 'Thesauri updated.', null, false));
                    await navigate(`../edit/${savedThesaurus._id}`, { replace: true });
                    setIsImporting(false);
                  }}
                  onFailure={() => {
                    setIsImporting(false);
                    notify('error', t('System', 'Error adding thesauri.', null, false));
                  }}
                />
              </div>
              <ThesaurusActions disabled={isImporting} />
            </div>
          )}
        </SettingsContent.Footer>
      </SettingsContent>
      <ThesaurusValueForm
        showSidepanel={showThesauriValueFormSidepanel}
        submit={addItemSubmit(thesaurusValues, setThesaurusValues)}
        value={itemFormValues}
        closePanel={() => {
          setShowThesauriValueFormSidepanel(false);
        }}
        thesaurusValues={thesaurusValues}
      />
      <GroupForm
        showSidepanel={showThesauriGroupFormSidepanel}
        submit={addGroupSubmit(thesaurusValues, setThesaurusValues)}
        value={groupFormValues}
        closePanel={() => {
          setShowThesauriGroupFormSidepanel(false);
        }}
      />
      {showNavigationModal && (
        <ConfirmNavigationModal setShowModal={setShowNavigationModal} onConfirm={blocker.proceed} />
      )}
      {confirmCallback !== undefined && (
        <DeletionModal confirmCallback={confirmCallback} setConfirmCallback={setConfirmCallback} />
      )}
    </div>
  );
};
export { EditThesaurus };
