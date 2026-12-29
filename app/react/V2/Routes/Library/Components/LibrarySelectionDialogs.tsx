import React from 'react';
import { Translate } from '#app/I18N/index.js';
import { ConfirmationModal } from '#V2/Components/UI/index.js';
import type { Entity } from '#V2/api/entities/types.js';
import { EntityProvider } from '#V2/Routes/Entity/Components/context/EntityContext.js';
import { ShareEntityModal } from '#V2/Routes/Entity/Components/share/index.js';

type LibrarySelectionDialogsProps = {
  dialog: 'delete' | 'permissions' | null;
  count: number;
  deleting: boolean;
  entity?: Entity;
  sharedIds: string[];
  onCancel: () => void;
  onConfirmDelete: () => Promise<void>;
  onClosePermissions: () => void;
};

const deleteTitle = (count: number) => (
  <Translate params={{ count: count.toLocaleString() }}>
    {count === 1 ? 'Delete {{count}} entity?' : 'Delete {{count}} entities?'}
  </Translate>
);

const LibrarySelectionDialogs = ({
  dialog,
  count,
  deleting,
  entity,
  sharedIds,
  onCancel,
  onConfirmDelete,
  onClosePermissions,
}: LibrarySelectionDialogsProps) => (
  <>
    {dialog === 'delete' ? (
      <ConfirmationModal
        header={deleteTitle(count)}
        acceptButton="Delete"
        dangerStyle
        disabled={deleting}
        onCancelClick={onCancel}
        onAcceptClick={() => {
          onConfirmDelete().catch(() => undefined);
        }}
      />
    ) : null}
    {dialog === 'permissions' && entity ? (
      <EntityProvider entity={entity}>
        <ShareEntityModal
          key={sharedIds.join('\u0000')}
          sharedIds={sharedIds}
          onClose={onClosePermissions}
        />
      </EntityProvider>
    ) : null}
  </>
);

export type { LibrarySelectionDialogsProps };
export { LibrarySelectionDialogs };
