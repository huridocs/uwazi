/* eslint-disable max-statements */
/* eslint-disable react/jsx-props-no-spreading */
import React, { useEffect, useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { Row } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { useAtomValue, useSetAtom } from 'jotai';
import { t, Translate } from '#app/I18N/index.js';
import { Template } from '#app/apiResponseTypes.js';
import { templatesAtom, relationshipTypesAtom } from '#app/V2/atoms/index.js';
import { Button, Table, Sidepanel, ConfirmationModal } from '#app/V2/Components/UI/index.js';
import { SettingsContent } from '#app/V2/Components/Layouts/SettingsContent.js';
import { useServices } from '#V2/services/index.js';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';
import { columns, Relationships, TableRelationshipType } from './components/TableComponents.js';
import { Form } from './components/Form.js';

const relationshipTypePanelTitle = (name?: string): string => {
  if (name === '') {
    return t('System', 'Add relationship type', null, false);
  }
  return t('System', 'Edit relationship type', null, false);
};

const RelationshipTypes = () => {
  const relationshipTypes = useLoaderData() as Relationships[];
  const revalidator = useRevalidator();
  const { relationshipTypes: relationshipTypesService } = useServices();

  const [isSidepanelOpen, setIsSidepanelOpen] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const { notify } = useRequestStatus();
  const setRelationshipTypes = useSetAtom(relationshipTypesAtom);
  const templates = useAtomValue(templatesAtom);

  interface formType extends Omit<Relationships, '_id'> {
    _id?: string;
  }
  const [formValues, setFormValues] = useState<formType>({} as Relationships);

  const [selectedItems, setSelectedItems] = useState<TableRelationshipType[]>([]);
  const [tableRelationshipTypes, setTableRelationshipTypes] = useState<TableRelationshipType[]>([]);

  useEffect(() => {
    setTableRelationshipTypes(
      relationshipTypes
        .map(relationshipType => {
          const templatesUsingIt = templates
            .map(tmpl => {
              const usingIt = tmpl.properties?.some(
                property => property.relationType === relationshipType._id
              );
              return usingIt ? tmpl : null;
            })
            .filter(tmpl => tmpl) as Template[];

          return {
            ...relationshipType,
            rowId: relationshipType._id,
            translation: t(relationshipType._id, relationshipType.name, null, false),
            templates: templatesUsingIt,
            disableRowSelection: Boolean(templatesUsingIt.length),
          };
        })
        .sort((a, b) => a.translation.localeCompare(b.translation))
    );
  }, [relationshipTypes, templates]);

  useEffect(() => {
    setRelationshipTypes(relationshipTypes);
  }, [relationshipTypes, setRelationshipTypes]);

  const edit = (row: Row<TableFeatures, Relationships>) => {
    setFormValues(row.original);
    setIsSidepanelOpen(true);
  };

  const add = () => {
    setFormValues({ name: '', rowId: 'NEW_REL' });
    setIsSidepanelOpen(true);
  };

  const submit = async (submitedData: Relationships) => {
    const { rowId, ...data } = submitedData;
    const [, error] = await relationshipTypesService.upsert(data);

    if (error) {
      notify(
        'error',
        t('System', 'An error occurred', null, false),
        undefined,
        error.detail ?? error.message
      );
    } else {
      notify('success', t('System', 'Updated', null, false));
    }

    setIsSidepanelOpen(false);
    await revalidator.revalidate();
  };

  const deleteSelected = async () => {
    const [, error] = await relationshipTypesService.delete(selectedItems.map(item => item._id));

    if (error) {
      notify(
        'error',
        t('System', 'An error occurred', null, false),
        undefined,
        error.detail ?? error.message
      );
    } else {
      notify('success', t('System', 'Updated', null, false));
      setSelectedItems([]);
    }

    setShowConfirmationModal(false);
    await revalidator.revalidate();
  };

  return (
    <div className="w-full h-full overflow-y-auto" data-testid="settings-relationship-types">
      <SettingsContent>
        <SettingsContent.Header title="Relationship types" />
        <SettingsContent.Body>
          <div data-testid="relationship-types">
            <Table
              enableSelections
              columns={columns({ edit })}
              data={tableRelationshipTypes}
              header={
                <Translate className="text-left text-base font-semibold text-ink">
                  Relationship types
                </Translate>
              }
              onSelect={({ selectedRows }) => {
                setSelectedItems(
                  tableRelationshipTypes.filter(relationship => relationship.rowId in selectedRows)
                );
              }}
            />
          </div>
        </SettingsContent.Body>
        <SettingsContent.Footer highlighted={selectedItems.length > 0}>
          {selectedItems.length > 0 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => setShowConfirmationModal(true)}
                variant="danger"
                data-testid="relationship-types-delete"
              >
                <Translate>Delete</Translate>
              </Button>
              <Translate
                params={{ selected: selectedItems.length, total: relationshipTypes.length }}
              >
                {'Selected {{selected}} of {{total}}'}
              </Translate>
            </div>
          )}
          {selectedItems.length === 0 && (
            <div className="flex justify-between w-full">
              <div className="flex gap-2">
                <Button type="button" onClick={add} data-testid="relationship-types-add">
                  <Translate>Add relationship type</Translate>
                </Button>
              </div>
            </div>
          )}
        </SettingsContent.Footer>
      </SettingsContent>
      <Sidepanel
        title={<span className="uppercase">{relationshipTypePanelTitle(formValues?.name)}</span>}
        isOpen={isSidepanelOpen}
        closeSidepanelFunction={() => setIsSidepanelOpen(false)}
        size="medium"
        withOverlay
      >
        <Form
          relationtype={formValues as Relationships}
          closePanel={() => setIsSidepanelOpen(false)}
          currentTypes={relationshipTypes}
          submit={submit}
        />
      </Sidepanel>
      {showConfirmationModal && (
        <ConfirmationModal
          size="lg"
          header={<Translate>Delete</Translate>}
          warningText={<Translate>Do you want to delete the following items?</Translate>}
          body={
            <ul className="flex flex-wrap max-w-md gap-8 list-disc list-inside">
              {selectedItems.map(item => (
                <li key={item.name}>{item.name}</li>
              ))}
            </ul>
          }
          onAcceptClick={deleteSelected}
          onCancelClick={() => setShowConfirmationModal(false)}
          dangerStyle
        />
      )}
    </div>
  );
};

export { RelationshipTypes };
