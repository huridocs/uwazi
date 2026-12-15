/* eslint-disable max-statements */
/* eslint-disable max-lines */
/* eslint-disable react/jsx-props-no-spreading */
import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useRevalidator } from 'react-router';
import { t, Translate } from '#app/I18N/index.js';
import { InputField, Select, MultiSelect } from '#V2/Components/Forms/index.js';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmationModal,
  Sidepanel,
} from '#V2/Components/UI/index.js';
import { validEmailFormat } from '#V2/shared/formatHelpers.js';
import { UserRole } from '#shared/types/userSchema.js';
import { QuestionMarkCircleIcon } from '@heroicons/react/20/solid';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';
import { useServices } from '#V2/services/index.js';
import { PermissionsListModal } from './PermissionsListModal.js';
import { User, Group } from '../types.js';

type SubmitType = 'formSubmit' | 'reset-2fa' | 'unlock-user' | 'reset-password' | undefined;

interface UserFormSidepanelProps {
  showSidepanel: boolean;
  setShowSidepanel: React.Dispatch<React.SetStateAction<boolean>>;
  setSelected: React.Dispatch<React.SetStateAction<User | Group | undefined>>;
  selectedUser?: User;
  users?: User[];
  groups?: Group[];
}

const userRoles = [
  { key: UserRole.ADMIN, value: UserRole.ADMIN, label: t('System', 'Admin', null, false) },
  {
    key: UserRole.EDITOR,
    value: UserRole.EDITOR,
    label: t('System', 'Editor', null, false),
  },
  {
    key: UserRole.COLLABORATOR,
    value: UserRole.COLLABORATOR,
    label: t('System', 'Collaborator', null, false),
  },
];

const isUnique = (nameVal: string, selectedUser?: User, users?: User[]) =>
  !users?.find(
    existingUser =>
      existingUser._id !== selectedUser?._id &&
      (existingUser.username?.trim().toLowerCase() === nameVal.trim().toLowerCase() ||
        existingUser.email?.trim().toLowerCase() === nameVal.trim().toLowerCase())
  );

const calculateSelectedGroups = (selectedGroups: string[], groups?: Group[]) =>
  selectedGroups.map(selectedGroup => {
    const group = groups?.find(originalGroup => originalGroup.name === selectedGroup);
    return { _id: group?._id as string, name: group?.name as string };
  });

const getFieldError = (field: 'username' | 'password' | 'email', type?: string) => {
  if (field === 'username') {
    switch (type) {
      case 'required':
        return 'Username is required';
      case 'isUnique':
        return 'Duplicated username';
      case 'maxLength':
        return 'Username is too long';
      case 'minLength':
        return 'Username is too short';
      case 'noSpaces':
        return 'Usernames cannot have spaces';
      default:
        break;
    }
  }

  if (field === 'email') {
    switch (type) {
      case 'format':
      case 'required':
        return 'A valid email is required';
      case 'isUnique':
        return 'Duplicated email';
      default:
        break;
    }
  }

  if (field === 'password' && type) {
    return 'Password is too long';
  }

  return undefined;
};

const UserFormSidepanel = ({
  showSidepanel,
  setShowSidepanel,
  setSelected,
  selectedUser,
  users,
  groups,
}: UserFormSidepanelProps) => {
  const { users: usersService } = useServices();
  const revalidator = useRevalidator();
  const { notify } = useRequestStatus();
  const [showModal, setShowModal] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const password = useRef<string>(undefined);
  const actionType = useRef<SubmitType>(undefined);

  const defaultValues =
    selectedUser ||
    ({
      username: '',
      email: '',
      password: '',
      role: 'collaborator',
      groups: [],
      rowId: 'NEW',
    } as User);

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors },
    setValue,
    reset,
    getValues,
  } = useForm({
    defaultValues,
    values: defaultValues,
  });

  const closeSidepanel = () => {
    reset(defaultValues);
    setResetSentEmail(null);
    setSelected(undefined);
    setShowSidepanel(false);
  };

  const notifyMutationError = (error: { detail?: string; message: string }) => {
    notify(
      'error',
      t('System', 'An error occurred', null, false),
      undefined,
      error.detail ?? error.message
    );
  };

  const saveUser = async (data: User, confirmation: string) => {
    const [, error] = await usersService.upsert(data, confirmation);

    if (error) {
      notifyMutationError(error);
      return;
    }

    notify(
      'success',
      data._id
        ? t('System', 'User updated', null, false)
        : t('System', 'Added new user', null, false)
    );
    await revalidator.revalidate();
    closeSidepanel();
  };

  const handleSecondaryAction = async (confirmation: string) => {
    if (!selectedUser) return;

    let error;

    switch (actionType.current) {
      case 'reset-password':
        [, error] = await usersService.requestPasswordReset(selectedUser);
        if (!error) {
          setResetSentEmail(selectedUser.email);
          notify(
            'success',
            t('System', 'Instructions to reset the password were sent to the user', null, false)
          );
        }
        break;
      case 'reset-2fa':
        [, error] = await usersService.reset2FA(selectedUser, confirmation);
        if (!error) {
          notify('success', t('System', 'Disabled 2FA', null, false));
        }
        break;
      case 'unlock-user':
        [, error] = await usersService.unlockAccount(selectedUser, confirmation);
        if (!error) {
          notify('success', t('System', 'Account unlocked successfully', null, false));
        }
        break;
      default:
        return;
    }

    if (error) {
      notifyMutationError(error);
      return;
    }

    if (actionType.current !== 'reset-password') {
      await revalidator.revalidate();
      closeSidepanel();
    }
  };

  const blockSidepanelPointer = showConfirmationModal || showModal;

  return (
    <>
      <div className={blockSidepanelPointer ? 'pointer-events-none' : undefined}>
        <Sidepanel
          isOpen={showSidepanel}
          withOverlay
          closeSidepanelFunction={closeSidepanel}
          title={selectedUser ? <Translate>Edit user</Translate> : <Translate>New user</Translate>}
        >
          <form
            onSubmit={handleSubmit(async data => saveUser(data, password.current || ''))}
            className="flex flex-col h-full"
            autoComplete="off"
          >
            <Sidepanel.Body>
              <div className="flex flex-col grow gap-4">
                <Card title={<Translate>General Information</Translate>}>
                  <div className="mb-4">
                    <InputField
                      label={<Translate className="block mb-1 font-semibold">Username</Translate>}
                      id="username"
                      errorMessage={getFieldError('username', errors.username?.type)}
                      //break autocomplete token for Chrome
                      //@ts-expect-error
                      autoComplete="new-username"
                      className="mb-1"
                      {...register('username', {
                        required: true,
                        validate: {
                          isUnique: username => isUnique(username, selectedUser, users),
                          noSpaces: username => !/\s/.test(username),
                        },
                        maxLength: 50,
                        minLength: 3,
                      })}
                    />
                  </div>

                  <Select
                    label={
                      <div className="flex gap-2 mb-1 font-semibold align-middle">
                        <Translate>User Role</Translate>
                        <button type="button" onClick={() => setShowModal(true)}>
                          <span className="sr-only">{t('System', 'Permission', null, false)}</span>
                          <QuestionMarkCircleIcon className="w-5" />
                        </button>
                      </div>
                    }
                    className="mb-4"
                    id="roles"
                    options={userRoles}
                    {...register('role')}
                  />

                  <div>
                    <InputField
                      label={<Translate className="block mb-1 font-semibold">Email</Translate>}
                      type="email"
                      //break autocomplete token for Chrome
                      //@ts-expect-error
                      autoComplete="new-email"
                      id="email"
                      className="mb-1"
                      errorMessage={getFieldError('email', errors.email?.type)}
                      {...register('email', {
                        required: true,
                        validate: {
                          isUnique: email => isUnique(email, selectedUser, users),
                          format: email => validEmailFormat(email),
                        },
                        maxLength: 256,
                      })}
                    />
                  </div>
                </Card>

                <Card title={<Translate>Security</Translate>}>
                  <InputField
                    label={
                      <span className="mb-1 font-semibold">
                        <Translate>Password</Translate>
                      </span>
                    }
                    id="password"
                    type="password"
                    //break autocomplete token for Chrome
                    //@ts-expect-error
                    autoComplete="new-password"
                    errorMessage={getFieldError('password', errors.password?.type)}
                    className="mb-4"
                    {...register('password', { maxLength: 50 })}
                  />

                  <div className="flex flex-col gap-1 w-fit md:with-full md:gap-4 md:flex-row md:justify-start">
                    {selectedUser?._id && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={async () => {
                            actionType.current = 'reset-password';
                            await handleSecondaryAction('');
                          }}
                        >
                          <Translate>Reset Password</Translate>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            actionType.current = 'reset-2fa';
                            setShowConfirmationModal(true);
                          }}
                        >
                          <Translate>Reset 2FA</Translate>
                        </Button>
                      </>
                    )}

                    {selectedUser?.accountLocked && (
                      <Button
                        type="button"
                        variant="dangerSecondary"
                        onClick={() => {
                          actionType.current = 'unlock-user';
                          setShowConfirmationModal(true);
                        }}
                      >
                        <Translate>Unlock account</Translate>
                      </Button>
                    )}
                  </div>
                  {resetSentEmail ? (
                    <div className="mt-3">
                      <AlertBanner variant="success" onDismiss={() => setResetSentEmail(null)}>
                        {`${t('System', 'Instructions to reset the password were sent to', null, false)} ${resetSentEmail}.`}
                      </AlertBanner>
                    </div>
                  ) : null}
                </Card>

                <div className="rounded-md border shadow-md border-[color-mix(in_srgb,var(--color-theme-border-default)_45%,transparent)] bg-(--color-theme-surface-raised)">
                  <MultiSelect
                    label={
                      <Translate className="block w-full text-base font-semibold">Groups</Translate>
                    }
                    onChange={selectedGroups => {
                      const values = calculateSelectedGroups(selectedGroups, groups);
                      setValue('groups', values, { shouldDirty: true });
                    }}
                    options={groups?.map(group => ({ label: group.name, value: group.name })) || []}
                    value={selectedUser?.groups?.map(userGroup => userGroup.name) || []}
                    placeholder={t('System', 'Nothing selected', null, false)}
                  />
                </div>
              </div>
            </Sidepanel.Body>
            <Sidepanel.Footer className="px-4 py-3">
              <div className="flex gap-2">
                <Button className="grow" type="button" variant="secondary" onClick={closeSidepanel}>
                  <Translate>Cancel</Translate>
                </Button>
                <Button
                  className="grow"
                  type="button"
                  onClick={async () => {
                    const valid = await trigger();
                    if (valid) {
                      actionType.current = 'formSubmit';
                      setShowConfirmationModal(true);
                    }
                  }}
                >
                  <Translate>Save</Translate>
                </Button>
              </div>
            </Sidepanel.Footer>
          </form>
        </Sidepanel>
      </div>
      <PermissionsListModal showModal={showModal} closeModal={() => setShowModal(false)} />
      {showConfirmationModal && (
        <ConfirmationModal
          header="Confirm"
          body="Confirm action"
          usePassword
          onCancelClick={() => setShowConfirmationModal(false)}
          onAcceptClick={async value => {
            password.current = value;

            if (actionType.current === 'formSubmit') {
              await saveUser(getValues(), value);
            } else {
              await handleSecondaryAction(value);
            }

            setShowConfirmationModal(false);
          }}
        />
      )}
    </>
  );
};

export { UserFormSidepanel };
