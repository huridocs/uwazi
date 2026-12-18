import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAtomValue } from 'jotai';
import { t, Translate } from '#app/I18N/index.js';
import { relationshipTypesAtom, templatesAtom } from '#V2/atoms/index.js';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';
import { PlusStrokeIcon } from '#V2/Components/CustomIcons/index.js';
import { Button, Modal } from '#V2/Components/UI/index.js';
import {
  useRelationships,
  useRelationshipsActions,
} from '#V2/Routes/Entity/Components/context/index.js';
import { useServices } from '#V2/services/index.js';
import {
  useRelationshipTypeMutations,
  type CreateRelationshipTypeResult,
  type DeleteRelationshipTypeResult,
} from '#V2/services/useRelationshipTypeMutations.js';
import { RelationshipTypeRow } from './RelationshipTypeRow.js';

const typeInputClassName =
  'flex-1 rounded-md border border-border bg-warm px-3 py-2 text-sm placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-carbon/20';

type Notify = ReturnType<typeof useRequestStatus>['notify'];

const relationTypeIdsInUse = (templates: { properties?: { relationType?: string }[] }[]) => {
  const ids = new Set<string>();
  templates.forEach(template => {
    template.properties?.forEach(property => {
      if (property.relationType) ids.add(property.relationType);
    });
  });
  return ids;
};

const reportCreatedRelationType = (
  result: CreateRelationshipTypeResult,
  actions: {
    notify: Notify;
    setDraftName: (name: string) => void;
    setDuplicateError: (value: boolean) => void;
  }
) => {
  if (result.status === 'duplicate') {
    actions.setDuplicateError(true);
    return;
  }
  if (result.status === 'error') {
    actions.notify('error', result.message);
    return;
  }
  actions.notify(
    'success',
    t('System', 'Added relation type "{{name}}"', null, false, undefined, {
      name: result.type.name,
    })
  );
  actions.setDraftName('');
  actions.setDuplicateError(false);
};

const useRelationTypeCounts = () => {
  const { manageRelationTypesOpen } = useRelationships();
  const relationshipTypes = useAtomValue(relationshipTypesAtom);
  const { relationshipTypes: relationshipTypesService } = useServices();
  const [refCounts, setRefCounts] = useState<{ [id: string]: number | undefined }>({});
  const idsKey = relationshipTypes.map(relationshipType => relationshipType._id).join(',');

  useEffect(() => {
    if (!manageRelationTypesOpen) {
      setRefCounts({});
      return undefined;
    }
    const controller = new AbortController();
    const loadCounts = async () => {
      const [counts] = await relationshipTypesService.countByTypes({
        signal: controller.signal,
      });
      if (!controller.signal.aborted && counts) setRefCounts(counts);
    };
    loadCounts().catch(() => undefined);
    return () => controller.abort();
  }, [manageRelationTypesOpen, idsKey, relationshipTypesService]);

  return { manageRelationTypesOpen, relationshipTypes, refCounts };
};

const usePendingRelationTypeDelete = (
  deleteType: (id: string) => Promise<DeleteRelationshipTypeResult>,
  notify: Notify
) => {
  const [pendingDeleteId, setPendingDeleteId] = useState<string>();
  const clearPending = useCallback(() => setPendingDeleteId(undefined), []);
  const handleDelete = useCallback(
    async (id: string) => {
      const result = await deleteType(id);
      if (result.status === 'error') {
        notify('error', result.message);
        return;
      }
      setPendingDeleteId(undefined);
    },
    [deleteType, notify]
  );
  return { pendingDeleteId, setPendingDeleteId, clearPending, handleDelete };
};

const useDraftRelationType = (
  create: (name: string) => Promise<CreateRelationshipTypeResult>,
  notify: Notify,
  clearPending: () => void
) => {
  const { closeManageRelationTypes } = useRelationshipsActions();
  const [draftName, setDraftName] = useState('');
  const [duplicateError, setDuplicateError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleClose = useCallback(() => {
    setDraftName('');
    setDuplicateError(false);
    clearPending();
    closeManageRelationTypes();
  }, [clearPending, closeManageRelationTypes]);

  const handleAdd = useCallback(async () => {
    if (!draftName.trim() || isSaving) return;
    setIsSaving(true);
    try {
      reportCreatedRelationType(await create(draftName), {
        notify,
        setDraftName,
        setDuplicateError,
      });
    } catch (error: unknown) {
      if (error instanceof Error) notify('error', error.message);
    } finally {
      setIsSaving(false);
    }
  }, [create, draftName, isSaving, notify]);

  return {
    draftName,
    setDraftName,
    duplicateError,
    setDuplicateError,
    isSaving,
    handleClose,
    handleAdd,
  };
};

const useManageRelationTypesModal = () => {
  const templates = useAtomValue(templatesAtom);
  const { notify } = useRequestStatus();
  const { create, delete: deleteType } = useRelationshipTypeMutations();
  const counts = useRelationTypeCounts();
  const inUseIds = useMemo(() => relationTypeIdsInUse(templates), [templates]);
  const { clearPending, ...pending } = usePendingRelationTypeDelete(deleteType, notify);
  const draft = useDraftRelationType(create, notify, clearPending);

  return { ...counts, inUseIds, notify, ...pending, ...draft };
};

const ManageRelationTypesModal = () => {
  const {
    manageRelationTypesOpen,
    relationshipTypes,
    refCounts,
    inUseIds,
    notify,
    pendingDeleteId,
    setPendingDeleteId,
    handleDelete,
    draftName,
    setDraftName,
    duplicateError,
    setDuplicateError,
    isSaving,
    handleClose,
    handleAdd,
  } = useManageRelationTypesModal();

  if (!manageRelationTypesOpen) return null;
  return (
    <Modal size="lg" ariaLabel={t('System', 'Manage relationship types', null, false)}>
      <Modal.Header>
        <div>
          <h3 className="text-base font-semibold text-ink">
            <Translate>Manage relationship types</Translate>
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            <Translate>Add or remove relationship types for this collection.</Translate>
          </p>
        </div>
        <Modal.CloseButton onClick={handleClose} />
      </Modal.Header>
      <Modal.Body className="space-y-1">
        {relationshipTypes.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-ink-secondary">
              <Translate>No relationship types</Translate>
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              <Translate>Add a type below.</Translate>
            </p>
          </div>
        ) : (
          relationshipTypes.map(relationshipType => (
            <RelationshipTypeRow
              key={relationshipType._id}
              name={relationshipType.name}
              inUse={inUseIds.has(relationshipType._id)}
              count={refCounts[relationshipType._id]}
              confirming={pendingDeleteId === relationshipType._id}
              onAskDelete={() => setPendingDeleteId(relationshipType._id)}
              onCancelDelete={() => setPendingDeleteId(undefined)}
              onConfirmDelete={async () => {
                await handleDelete(relationshipType._id).catch(error => {
                  notify('error', error.message);
                });
              }}
            />
          ))
        )}
      </Modal.Body>
      <Modal.Footer className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draftName}
            onChange={event => {
              setDraftName(event.target.value);
              setDuplicateError(false);
            }}
            onKeyDown={async event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                await handleAdd();
              }
            }}
            placeholder={t('System', 'New relation type label…', null, false)}
            className={typeInputClassName}
          />
          <Button
            variant="primary"
            className="inline-flex items-center gap-1"
            onClick={handleAdd}
            disabled={!draftName.trim() || isSaving}
          >
            <PlusStrokeIcon className="h-3 w-3" aria-hidden="true" />
            <Translate>Add</Translate>
          </Button>
        </div>
        {duplicateError ? (
          <p className="text-xs text-seal">
            <Translate>Already exists</Translate>
          </p>
        ) : null}
      </Modal.Footer>
    </Modal>
  );
};

export { ManageRelationTypesModal };
