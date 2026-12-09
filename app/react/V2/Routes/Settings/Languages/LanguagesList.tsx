/* eslint-disable react/jsx-props-no-spreading */
import React, { useState } from 'react';
import { useLoaderData } from 'react-router';
import { useAtomValue } from 'jotai';
import { Row, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Translate, t } from '#app/I18N/index.js';
import { settingsAtom } from '#app/V2/atoms/settingsAtom.js';
import { Button, Table, ConfirmationModal } from '#V2/Components/UI/index.js';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';
import { useServices } from '#V2/services/index.js';
import { registerTask, notify as bridgeNotify } from '#V2/utils/notifyBridge.js';
import { SettingsContent } from '#app/V2/Components/Layouts/SettingsContent.js';
import { LanguageSchema } from '#shared/types/commonTypes.js';
import { InstallLanguagesModal } from './components/InstallLanguagesModal.js';
import { TableLanguages, toTableLanguages } from './toTableLanguages.js';
import {
  DefaultHeader,
  LabelHeader,
  ResetHeader,
  UninstallHeader,
  DefaultButton,
  ResetButton,
  UninstallButton,
  LanguageLabel,
} from './components/TableComponents.js';

const columnHelper = createColumnHelper<TableFeatures, TableLanguages>();

// eslint-disable-next-line max-statements
const LanguagesList = () => {
  const { languages: collectionLanguages = [] } = useAtomValue(settingsAtom);
  const { languages: languagesService } = useServices();
  const { notify } = useRequestStatus();
  const [modalProps, setModalProps] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const availableLanguages = useLoaderData() as LanguageSchema[];
  const notInstalledLanguages = availableLanguages.filter(
    l => !collectionLanguages.find(cl => cl.key === l.key)
  );
  const languages = toTableLanguages(availableLanguages, collectionLanguages);

  const confirmAction = (
    message: string,
    acceptLabel: string,
    handleAcceptedAction: () => void
  ) => {
    setModalProps({
      header: t('System', 'Are you sure?', null, false),
      body: message,
      acceptButton: acceptLabel,
      cancelButton: t('System', 'No, cancel', null, false),
      warningText: t('System', 'Other users will be affected by this action!', null, false),
      confirmWord: t('System', 'CONFIRM', null, false),
      onAcceptClick: handleAcceptedAction,
      onCancelClick: () => setShowModal(false),
      size: 'md',
    });
    setShowModal(true);
  };

  const resetModal = (row: Row<TableFeatures, LanguageSchema>) => {
    confirmAction('You are about to reset a language.', 'Reset', async () => {
      setShowModal(false);
      const language = row.original as LanguageSchema;
      const [, error] = await languagesService.populateTranslations(language.key);
      if (error) {
        notify(
          'error',
          t('System', 'An error occurred', null, false),
          undefined,
          error.detail ?? error.message
        );
        return;
      }
      notify('success', t('System', 'Language reset success', null, false));
    });
  };

  const setDefaultLanguage = async (row: Row<TableFeatures, LanguageSchema>) => {
    const language = row.original as LanguageSchema;
    const [, error] = await languagesService.setDefaultLanguage(language.key);
    if (error) {
      notify(
        'error',
        t('System', 'An error occurred', null, false),
        undefined,
        error.detail ?? error.message
      );
      return;
    }
    notify('success', t('System', 'Default language change success', null, false));
  };

  const uninstallModal = (row: Row<TableFeatures, LanguageSchema>) => {
    confirmAction('You are about to uninstall a language.', 'Uninstall', async () => {
      setShowModal(false);
      const language = row.original as LanguageSchema;
      const [, error] = await languagesService.deleteLanguage(language.key);
      if (error) {
        bridgeNotify(
          t('System', 'An error occurred', null, false),
          'error',
          error.detail ?? error.message
        );
      } else {
        registerTask('language-uninstall', t('System', 'Uninstalling language', null, false));
      }
    });
  };

  const columns = [
    columnHelper.accessor('label', {
      id: 'label',
      header: LabelHeader,
      cell: LanguageLabel,
      meta: { headerClassName: 'w-9/12' },
    }),
    columnHelper.accessor('default', {
      header: DefaultHeader,
      cell: DefaultButton,
      enableSorting: false,
      meta: { action: setDefaultLanguage, headerClassName: 'text-center w-1/12' },
    }),
    columnHelper.accessor('key', {
      header: ResetHeader,
      cell: ResetButton,
      enableSorting: false,
      meta: { action: resetModal, headerClassName: 'text-center w-1/12' },
    }),
    columnHelper.accessor('_id', {
      header: UninstallHeader,
      cell: UninstallButton,
      enableSorting: false,
      meta: { action: uninstallModal, headerClassName: 'text-center w-1/12' },
    }),
  ];

  return (
    <div className="w-full h-full overflow-y-auto" data-testid="settings-languages">
      <SettingsContent>
        <SettingsContent.Header title="Languages" />
        <SettingsContent.Body>
          <div data-testid="languages">
            <Table
              columns={columns}
              data={languages}
              header={
                <Translate className="text-left text-base font-semibold text-ink">
                  Active languages
                </Translate>
              }
              defaultSorting={[{ id: 'label', desc: false }]}
            />
          </div>
        </SettingsContent.Body>
        <SettingsContent.Footer>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setShowInstallModal(true);
              }}
            >
              <Translate>Install Language(s)</Translate>
            </Button>
          </div>
        </SettingsContent.Footer>
      </SettingsContent>
      {showModal && (
        <div className="container w-10 h-10">
          <ConfirmationModal {...modalProps} size="md" />
        </div>
      )}
      {showInstallModal && (
        <InstallLanguagesModal
          setShowModal={setShowInstallModal}
          languages={notInstalledLanguages}
        />
      )}
    </div>
  );
};

export type { TableLanguages };
export { LanguagesList };
