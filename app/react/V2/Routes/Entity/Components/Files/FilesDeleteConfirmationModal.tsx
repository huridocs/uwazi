import React from 'react';
import { Translate } from '#app/I18N/index.js';
import { ConfirmationModal } from '#V2/Components/UI/index.js';
import { useEntityFiles } from './EntityFilesContext.js';

const FilesDeleteConfirmationModal = () => {
  const { pendingDeleteRows, closeDeleteModal, deleteRows } = useEntityFiles();

  if (!pendingDeleteRows.length) {
    return null;
  }

  const isBulk = pendingDeleteRows.length > 1;
  const header = isBulk ? (
    <Translate params={{ count: pendingDeleteRows.length }}>{'Delete {{count}} files?'}</Translate>
  ) : (
    'Delete file?'
  );
  const body = isBulk ? (
    <Translate params={{ count: pendingDeleteRows.length }}>
      {'Are you sure you want to delete {{count}} files?'}
    </Translate>
  ) : (
    <Translate params={{ name: pendingDeleteRows[0].displayName }}>
      {'Are you sure you want to delete "{{name}}"?'}
    </Translate>
  );

  return (
    <ConfirmationModal
      header={header}
      body={body}
      acceptButton="Delete"
      onCancelClick={closeDeleteModal}
      onAcceptClick={() => {
        const result = deleteRows();
        if (result instanceof Promise) {
          result.catch(() => undefined);
        }
      }}
      dangerStyle
    />
  );
};

export { FilesDeleteConfirmationModal };
