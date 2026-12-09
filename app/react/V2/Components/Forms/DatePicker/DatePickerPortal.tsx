import React, { type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

type DatePickerPortalProps = {
  id: string;
  className?: string;
  testId?: string;
};

const portalStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 1100,
  pointerEvents: 'none',
};

const DatePickerPortal = ({ id, className = '', testId }: DatePickerPortalProps) =>
  createPortal(
    <div
      id={id}
      data-test-id={testId}
      style={portalStyle}
      className={`tw-datepicker tw-datepicker-portal ${className}`.trim()}
    />,
    document.body
  );

export type { DatePickerPortalProps };
export { DatePickerPortal };
