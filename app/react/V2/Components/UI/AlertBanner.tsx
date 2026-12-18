import React, { type ReactNode } from 'react';
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { t } from '#app/I18N/index.js';

type AlertBannerVariant = 'warning' | 'error' | 'success';

type AlertBannerProps = {
  variant: AlertBannerVariant;
  children: ReactNode;
  /** Draws a × that hides the banner. */
  onDismiss?: () => void;
};

const variantClass: Record<
  AlertBannerVariant,
  { shell: string; text: string; Icon: typeof ExclamationTriangleIcon }
> = {
  warning: {
    shell: 'bg-warning-light',
    text: 'text-[color-mix(in_srgb,var(--warning)_65%,var(--text-primary))]',
    Icon: ExclamationTriangleIcon,
  },
  error: {
    shell: 'bg-seal-tint',
    text: 'text-[color-mix(in_srgb,var(--accent-seal)_65%,var(--text-primary))]',
    Icon: ExclamationCircleIcon,
  },
  success: {
    shell: 'bg-success-light',
    text: 'text-[color-mix(in_srgb,var(--success)_65%,var(--text-primary))]',
    Icon: CheckCircleIcon,
  },
};

const AlertBanner = ({ variant, children, onDismiss }: AlertBannerProps) => {
  const { shell, text, Icon } = variantClass[variant];

  return (
    <div
      className={`flex items-start gap-3 rounded-lg px-4 py-3 text-sm ${shell} ${text}`}
      // A success is news, not an interruption.
      role={variant === 'success' ? 'status' : 'alert'}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="flex-1">{children}</div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('System', 'Dismiss', null, false)}
          className="shrink-0 -my-0.5 -me-1 rounded p-0.5 opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          <XMarkIcon className="h-3.5 w-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
};

export { AlertBanner };
export type { AlertBannerProps, AlertBannerVariant };
