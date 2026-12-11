import React, { useCallback, useState } from 'react';
import type { TextSelection } from '@huridocs/react-text-selection-handler';
import { PencilIcon, PlusIcon } from '@heroicons/react/24/outline';
import { Translate } from '#app/I18N/index.js';
import { Settings2StrokeIcon } from '#V2/Components/CustomIcons/index.js';
import {
  Button,
  ConfirmationModal,
  NeedAuthorization,
  SelectControls,
} from '#V2/Components/UI/index.js';
import { useActiveRelationshipHighlight } from '#V2/Routes/Entity/Components/document/index.js';
import {
  EntityWriteAuthorization,
  useDocumentPdf,
  useEnsureResolved,
  useRelationshipsActions,
  useRelationshipsPanelUi,
  useRelationshipsSelection,
} from '#V2/Routes/Entity/Components/context/index.js';
import { useEntityTabNavigation } from '#V2/Routes/Entity/Tabs/EntityTabsContext.js';
import { useRelationshipBulkDelete } from '../hooks/useRelationshipBulkDelete.js';
import { useEntityRelationshipMarkers } from '../hooks/useDocumentRelationships.js';
import { CompactRelationshipsEditBar } from './CompactRelationshipsEditBar.js';

const iconClass = 'h-3 w-3 shrink-0';

const selectionState = (sourceMarkers: { _id: string }[], selected: Set<string>) => {
  const totalCount = sourceMarkers.length;
  const selectedCount = selected.size;
  return {
    totalCount,
    selectedCount,
    hasSelection: selectedCount > 0,
    allSelected: totalCount > 0 && selectedCount === totalCount,
    allIds: sourceMarkers.map(marker => marker._id),
  };
};

type RelationshipCommandsInput = {
  selected: Set<string>;
  setSelected: React.Dispatch<React.SetStateAction<Set<string>>>;
  setEditMode: React.Dispatch<React.SetStateAction<boolean>>;
  setConfirmDelete: React.Dispatch<React.SetStateAction<boolean>>;
  activeRelationshipId?: string | null;
  clearRelationshipSelection: () => void;
  documentPdfSelection?: TextSelection;
  focusRelationshipsPanel: () => void;
  openCreateRelationship: (selection?: TextSelection) => void;
};

const useRelationshipCommands = ({
  selected,
  setSelected,
  setEditMode,
  setConfirmDelete,
  activeRelationshipId,
  clearRelationshipSelection,
  documentPdfSelection,
  focusRelationshipsPanel,
  openCreateRelationship,
}: RelationshipCommandsInput) => {
  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setConfirmDelete(false);
  }, [setConfirmDelete, setSelected]);

  const { isDeleting, deleteSelected } = useRelationshipBulkDelete(selected, () => {
    if (activeRelationshipId && selected.has(activeRelationshipId)) {
      clearRelationshipSelection();
    }
    clearSelection();
  });

  const cancelEdit = useCallback(() => {
    clearSelection();
    setEditMode(false);
  }, [clearSelection, setEditMode]);

  const handleConfirmDelete = useCallback(async () => {
    await deleteSelected();
  }, [deleteSelected]);

  const handleCreate = useCallback(() => {
    openCreateRelationship(documentPdfSelection);
    focusRelationshipsPanel();
  }, [documentPdfSelection, focusRelationshipsPanel, openCreateRelationship]);

  return { isDeleting, cancelEdit, handleConfirmDelete, handleCreate };
};

const useRelationshipsActionModel = () => {
  const sourceMarkers = useEntityRelationshipMarkers();
  const {
    relationshipsEditMode: editMode,
    setRelationshipsEditMode: setEditMode,
    selectedRelationshipIds: selected,
    setSelectedRelationshipIds: setSelected,
  } = useRelationshipsSelection();
  const { openCreateRelationship, openManageRelationTypes } = useRelationshipsActions();
  const { documentPdfSelection } = useDocumentPdf();
  const { focusRelationshipsPanel } = useEntityTabNavigation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { activeRelationshipId, clearRelationshipSelection } = useActiveRelationshipHighlight();
  const summary = selectionState(sourceMarkers, selected);
  const commands = useRelationshipCommands({
    selected,
    setSelected,
    setEditMode,
    setConfirmDelete,
    activeRelationshipId,
    clearRelationshipSelection,
    documentPdfSelection,
    focusRelationshipsPanel,
    openCreateRelationship,
  });

  return {
    editMode,
    setEditMode,
    setSelected,
    openManageRelationTypes,
    confirmDelete,
    setConfirmDelete,
    ...summary,
    ...commands,
  };
};

type RelationshipsActionBarProps = {
  compact?: boolean;
};

const RelationshipsActionBar = ({ compact = false }: RelationshipsActionBarProps) => {
  const {
    editMode,
    setEditMode,
    setSelected,
    openManageRelationTypes,
    confirmDelete,
    setConfirmDelete,
    totalCount,
    selectedCount,
    hasSelection,
    allSelected,
    allIds,
    isDeleting,
    cancelEdit,
    handleConfirmDelete,
    handleCreate,
  } = useRelationshipsActionModel();
  const { setExpandAllSignal } = useRelationshipsPanelUi();
  const ensureResolved = useEnsureResolved();
  const compactEditBar = compact && editMode;
  const applySelection = (ids: string[]) => {
    setSelected(new Set(ids));
    setExpandAllSignal(signal => signal + 1);
    ensureResolved().catch(() => undefined);
  };

  return (
    <EntityWriteAuthorization>
      {compactEditBar ? (
        <CompactRelationshipsEditBar
          hasSelection={hasSelection}
          allSelected={allSelected}
          selectedCount={selectedCount}
          totalCount={totalCount}
          isDeleting={isDeleting}
          onCreate={handleCreate}
          onManageTypes={openManageRelationTypes}
          onSelectAll={() => applySelection(allIds)}
          onDeselectAll={() => applySelection([])}
          onDelete={() => setConfirmDelete(true)}
          onCancel={cancelEdit}
        />
      ) : (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {!editMode ? (
            <Button
              variant="warm"
              className="inline-flex items-center"
              onClick={() => setEditMode(true)}
            >
              <PencilIcon className={iconClass} />
              <Translate>Edit</Translate>
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="warm" className="inline-flex items-center" onClick={handleCreate}>
                <PlusIcon className={iconClass} />
                <Translate>Create relationship</Translate>
              </Button>
              <NeedAuthorization roles={['admin']}>
                <Button
                  variant="warm"
                  className="inline-flex items-center"
                  onClick={openManageRelationTypes}
                >
                  <Settings2StrokeIcon
                    className={`${iconClass} text-ink-tertiary`}
                    aria-hidden="true"
                  />
                  <Translate>Manage types</Translate>
                </Button>
              </NeedAuthorization>
              <SelectControls
                allSelected={allSelected}
                hasSelection={hasSelection}
                totalCount={totalCount}
                onSelectAll={() => applySelection(allIds)}
                onDeselectAll={() => applySelection([])}
              />
            </div>
          )}
          {editMode && (
            <div className="flex items-center gap-2">
              {hasSelection && (
                <>
                  <span className="text-xs text-ink-secondary">
                    <Translate params={{ selected: selectedCount, total: totalCount }}>
                      {'Selected {{selected}} of {{total}}'}
                    </Translate>
                  </span>
                  <Button
                    variant="danger"
                    onClick={() => setConfirmDelete(true)}
                    disabled={isDeleting}
                  >
                    <Translate>Delete</Translate>
                  </Button>
                </>
              )}
              <Button variant="warm" onClick={cancelEdit} disabled={isDeleting}>
                <Translate>Cancel</Translate>
              </Button>
            </div>
          )}
        </div>
      )}

      {confirmDelete && (
        <ConfirmationModal
          header={
            selectedCount === 1 ? (
              <Translate>Delete relationship</Translate>
            ) : (
              <Translate>Delete relationships</Translate>
            )
          }
          body={
            selectedCount === 1 ? (
              <Translate>
                Are you sure you want to delete this relationship? This action cannot be undone.
              </Translate>
            ) : (
              <Translate params={{ count: selectedCount }}>
                {
                  'Are you sure you want to delete {{count}} relationships? This action cannot be undone.'
                }
              </Translate>
            )
          }
          acceptButton={<Translate>Delete</Translate>}
          cancelButton={<Translate>Cancel</Translate>}
          dangerStyle
          disabled={isDeleting}
          onAcceptClick={handleConfirmDelete}
          onCancelClick={() => !isDeleting && setConfirmDelete(false)}
        />
      )}
    </EntityWriteAuthorization>
  );
};

export { RelationshipsActionBar };
