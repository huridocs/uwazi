import React from 'react';
import { createPortal } from 'react-dom';

type DatePickerPortalProps = {
  id: string;
  className?: string;
  testId?: string;
};

const DatePickerPortal = ({ id, className = '', testId }: DatePickerPortalProps) =>
  createPortal(
    <div
      id={id}
      data-test-id={testId}
      className={`tw-datepicker tw-datepicker-portal fixed inset-0 z-[1100] pointer-events-none ${className}`.trim()}
    />,
    document.body
  );

export type { DatePickerPortalProps };
export { DatePickerPortal };
