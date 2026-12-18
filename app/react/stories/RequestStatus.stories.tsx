import React, { useEffect, useState } from 'react';
import { useSetAtom } from 'jotai';
import preview from '#storybook/preview';
import { RequestStatus } from '#V2/Components/UI/Notifications/RequestStatus.js';
import { NotificationsPanel } from '#V2/Components/UI/Notifications/NotificationsPanel.js';
import { useRequestStatus } from '#V2/atoms/requestStatusAtom.js';
import { localeAtom, translationsAtom } from '#V2/atoms/index.js';
import { formatContractErrorNotification } from '#V2/shared/translateErrorMessage.js';

const meta = preview.meta({
  title: 'Components/Notifications/RequestStatus',
});

/** System keys for the contract-error demo (production CSV shape: code → English template). */
const CONTRACT_ERROR_TRANSLATIONS = {
  en: {
    'user.duplicated_user': 'The username "{username}" already exists',
    'An error occurred': 'An error occurred',
    'validation_error.invalid_date': 'must be a date ({format})',
    'validation_error.required': "must have required property '{property}'",
  },
  es: {
    'user.duplicated_user': 'El nombre de usuario "{username}" ya existe',
    'An error occurred': 'Ha ocurrido un error',
    'validation_error.invalid_date': 'debe ser una fecha ({format})',
    'validation_error.required': "falta la propiedad obligatoria '{property}'",
  },
};

const translateSystem = (locale: 'en' | 'es', key: string, text: string) =>
  CONTRACT_ERROR_TRANSLATIONS[locale][key as keyof (typeof CONTRACT_ERROR_TRANSLATIONS)['en']] ??
  text;

const notifyFromContract = (
  locale: 'en' | 'es',
  problem: Parameters<typeof formatContractErrorNotification>[0],
  notify: ReturnType<typeof useRequestStatus>['notify'],
  openPanel?: ReturnType<typeof useRequestStatus>['openPanel']
) => {
  const contract = formatContractErrorNotification(problem, (key, text) =>
    translateSystem(locale, key, text)
  );
  notify(
    'error',
    contract?.title ?? translateSystem(locale, 'An error occurred', 'An error occurred'),
    undefined,
    contract?.details
  );
  openPanel?.();
};

const statusColors: Record<string, string> = {
  success: 'text-green-600',
  warning: 'text-yellow-500',
  error: 'text-error-600',
  loading: 'text-indigo-600',
};

const ActionButton = ({
  label,
  onClick,
  variant = 'default',
}: {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'danger';
}) => {
  const variantClass: Record<string, string> = {
    default: 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-300',
    success: 'bg-green-50 hover:bg-green-100 text-green-700 border-green-300',
    warning: 'bg-yellow-50 hover:bg-yellow-100 text-yellow-700 border-yellow-300',
    error: 'bg-error-50 hover:bg-error-100 text-error-700 border-error-300',
    info: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-300',
    danger: 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${variantClass[variant]}`}
    >
      {label}
    </button>
  );
};

const Playground = () => {
  const {
    notify,
    openPanel,
    registerTask,
    updateTask,
    endTask,
    clearAll,
    setConnected,
    startLoading,
    endLoading,
    overallStatus,
    isConnected,
    isLoading,
    hasRunningTasks,
    notifications,
    tasks,
  } = useRequestStatus();

  const setLocale = useSetAtom(localeAtom);
  const setTranslations = useSetAtom(translationsAtom);
  const [demoLocale, setDemoLocale] = useState<'en' | 'es'>('es');
  const [isRTL, setIsRTL] = useState(false);
  const [barColor, setBarColor] = useState('#12486B');

  useEffect(() => {
    setLocale(demoLocale);
    setTranslations([
      {
        locale: 'en',
        contexts: [{ id: 'System', label: 'System', values: CONTRACT_ERROR_TRANSLATIONS.en }],
      },
      {
        locale: 'es',
        contexts: [{ id: 'System', label: 'System', values: CONTRACT_ERROR_TRANSLATIONS.es }],
      },
    ]);
  }, [demoLocale, setLocale, setTranslations]);

  const fireDuplicatedUserError = () => {
    notifyFromContract(
      demoLocale,
      {
        type: 'user.duplicated_user',
        message: 'The username "{username}" already exists',
        params: { username: 'joao' },
      },
      notify,
      openPanel
    );
  };

  const fireValidationError = () => {
    notifyFromContract(
      demoLocale,
      {
        type: 'validation_error',
        errors: [
          {
            type: 'invalid_date',
            message: 'must be a date ({format})',
            params: { format: 'YYYY-MM-DD' },
          },
          {
            type: 'required',
            message: "must have required property '{property}'",
            params: { property: 'title' },
          },
        ],
      },
      notify,
      openPanel
    );
  };

  const ago = (ms: number) => new Date(Date.now() - ms);
  const SEC = 1000;
  const MIN = 60 * SEC;
  const HR = 60 * MIN;
  const DAY = 24 * HR;

  const loadDemoNotifications = () => {
    notify(
      'success',
      'Entity saved successfully.',
      'All fields were valid.',
      undefined,
      ago(10 * SEC)
    );
    notify('info', 'A new version of Uwazi is available.', undefined, undefined, ago(3 * MIN));
    notify(
      'warning',
      'Some fields could not be validated.',
      'Check highlighted fields and try again.',
      undefined,
      ago(20 * MIN)
    );
    {
      const contract = formatContractErrorNotification(
        {
          type: 'user.duplicated_user',
          message: 'The username "{username}" already exists',
          params: { username: 'joao' },
        },
        (key, text) => translateSystem(demoLocale, key, text)
      );
      notify(
        'error',
        contract?.title ?? translateSystem(demoLocale, 'An error occurred', 'An error occurred'),
        undefined,
        contract?.details,
        ago(2 * HR)
      );
    }
    notify(
      'success',
      'Batch import completed.',
      '120 documents imported.',
      undefined,
      ago(25 * HR)
    );
    notify('warning', 'Storage usage above 80%.', undefined, undefined, ago(3 * DAY));
    {
      const contract = formatContractErrorNotification(
        {
          type: 'validation_error',
          errors: [
            {
              type: 'invalid_date',
              message: 'must be a date ({format})',
              params: { format: 'YYYY-MM-DD' },
            },
            {
              type: 'required',
              message: "must have required property '{property}'",
              params: { property: 'title' },
            },
          ],
        },
        (key, text) => translateSystem(demoLocale, key, text)
      );
      notify(
        'error',
        contract?.title ?? translateSystem(demoLocale, 'An error occurred', 'An error occurred'),
        undefined,
        contract?.details,
        ago(10 * DAY)
      );
    }
  };

  const loadArabicNotifications = () => {
    notify('success', 'تم حفظ الكيان بنجاح.', 'جميع الحقول كانت صالحة.');
    notify(
      'warning',
      'تعذّر التحقق من بعض الحقول.',
      'يرجى مراجعة الحقول المُعلَّمة والمحاولة مجدداً.'
    );
    notify(
      'error',
      'فشل حفظ الكيان.',
      'انتهت مهلة الشبكة. يرجى المحاولة مرة أخرى.',
      'خطأ: ETIMEDOUT\n  في Socket.connect (net.js:1141:14)'
    );
    notify('info', 'يتوفر إصدار جديد من أوازي.');
  };

  const TASK_ID = 'story-task';

  return (
    <div
      className="tw-content h-[700px] overflow-hidden bg-gray-50 p-6"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <NotificationsPanel />
      <div className="max-w-3xl mx-auto h-full overflow-y-auto flex flex-col gap-6">
        {/* Header: dot lives here */}
        <div
          className="flex items-center justify-between rounded-xl px-5 py-3 shadow-sm"
          style={{ backgroundColor: barColor }}
        >
          <span className="text-sm font-semibold text-white/70">RequestStatus Playground</span>
          <div className="flex items-center gap-3">
            <span className="text-white/70">Bar color:</span>
            <input
              type="color"
              value={barColor}
              onChange={e => setBarColor(e.target.value)}
              title="Bar background color"
              className="w-6 h-6 rounded cursor-pointer border-1 p-0 bg-transparent"
            />
            <button
              type="button"
              onClick={() => setIsRTL(r => !r)}
              className={`px-3 py-1 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                isRTL
                  ? 'bg-indigo-100 text-indigo-700 border-indigo-300'
                  : 'bg-gray-100 text-gray-500 border-gray-300 hover:bg-gray-200'
              }`}
              title="Toggle right-to-left layout"
            >
              {isRTL ? 'RTL ✓' : 'RTL'}
            </button>
            <RequestStatus />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Notifications */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Notifications
            </h2>
            <div className="flex flex-wrap gap-2">
              <ActionButton
                label="Add Success"
                variant="success"
                onClick={() =>
                  notify('success', 'Entity saved successfully.', 'All fields were valid.')
                }
              />
              <ActionButton
                label="Add Warning"
                variant="warning"
                onClick={() =>
                  notify(
                    'warning',
                    'Some fields could not be validated.',
                    'Check highlighted fields and try again.'
                  )
                }
              />
              <ActionButton label="Add Error" variant="error" onClick={fireDuplicatedUserError} />
              <ActionButton
                label="Add Info"
                variant="info"
                onClick={() => notify('info', 'A new version of Uwazi is available.')}
              />
              <ActionButton
                label="Load Demo Notifications"
                variant="info"
                onClick={loadDemoNotifications}
              />
              <ActionButton
                label="Load Arabic Notifications"
                variant="info"
                onClick={loadArabicNotifications}
              />
              <ActionButton
                label="Contract error (user.duplicated_user)"
                variant="error"
                onClick={fireDuplicatedUserError}
              />
              <ActionButton
                label="Contract validation_error + sub-errors"
                variant="error"
                onClick={fireValidationError}
              />
              <ActionButton
                label={demoLocale === 'es' ? 'Locale: ES (click → EN)' : 'Locale: EN (click → ES)'}
                variant="info"
                onClick={() => setDemoLocale(prev => (prev === 'es' ? 'en' : 'es'))}
              />
              <ActionButton label="Clear All" variant="danger" onClick={clearAll} />
            </div>
            <p className="text-xs text-gray-500">
              {
                'Contract buttons use production keys (type + params). Open the beacon to see the translated notification. Sub-errors use validation_error.<type>.'
              }
            </p>
          </div>

          {/* Tasks */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Tasks</h2>
            <div className="flex flex-wrap gap-2">
              <ActionButton
                label="Register Task"
                variant="info"
                onClick={() => registerTask(TASK_ID, 'Uploading document batch...', undefined, 0)}
              />
              <ActionButton
                label="Update → 25%"
                onClick={() => updateTask(TASK_ID, { progress: 25 })}
              />
              <ActionButton
                label="Update → 50%"
                onClick={() => updateTask(TASK_ID, { progress: 50 })}
              />
              <ActionButton
                label="Update → 75%"
                onClick={() => updateTask(TASK_ID, { progress: 75 })}
              />
              <ActionButton
                label="End Task (complete)"
                variant="success"
                onClick={() => endTask(TASK_ID, 'completed')}
              />
              <ActionButton
                label="End Task (failed)"
                variant="error"
                onClick={() => endTask(TASK_ID, 'failed')}
              />
            </div>
          </div>

          {/* Loading */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Loading State
            </h2>
            <p className="text-xs text-gray-400">
              Triggers the animated 3-dot state. Independent from tasks.
            </p>
            <div className="flex gap-2">
              <ActionButton label="Start Loading" variant="info" onClick={startLoading} />
              <ActionButton label="End Loading" variant="default" onClick={endLoading} />
            </div>
          </div>

          {/* Connection */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Connection
            </h2>
            <div className="flex gap-2">
              <ActionButton
                label="Simulate Disconnect"
                variant="error"
                onClick={() => setConnected(false)}
              />
              <ActionButton
                label="Reconnect"
                variant="success"
                onClick={() => setConnected(true)}
              />
            </div>
          </div>

          {/* Live state readout */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Live State
            </h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <dt className="text-gray-500">overallStatus</dt>
              <dd
                className={`font-mono font-semibold ${statusColors[overallStatus] ?? 'text-gray-700'}`}
              >
                {overallStatus}
              </dd>

              <dt className="text-gray-500">isLoading</dt>
              <dd
                className={`font-mono font-semibold ${isLoading ? 'text-indigo-600' : 'text-gray-400'}`}
              >
                {String(isLoading)}
              </dd>

              <dt className="text-gray-500">isConnected</dt>
              <dd
                className={`font-mono font-semibold ${isConnected ? 'text-green-600' : 'text-error-600'}`}
              >
                {String(isConnected)}
              </dd>

              <dt className="text-gray-500">hasRunningTasks</dt>
              <dd
                className={`font-mono font-semibold ${hasRunningTasks ? 'text-indigo-600' : 'text-gray-400'}`}
              >
                {String(hasRunningTasks)}
              </dd>

              <dt className="text-gray-500">notifications</dt>
              <dd className="font-mono font-semibold text-gray-700">{notifications.length}</dd>

              <dt className="text-gray-500">tasks</dt>
              <dd className="font-mono font-semibold text-gray-700">{tasks.length}</dd>
            </dl>
          </div>
        </div>

        {/* Instructions */}
        <p className="text-xs text-gray-400 text-center">
          Click the status dot (top right) to open the notifications panel.
        </p>
      </div>
    </div>
  );
};

const PlaygroundStory = meta.story({
  render: () => <Playground />,
});

export { PlaygroundStory as Playground };
