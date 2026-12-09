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
      className={`tw-datepicker tw-datepicker-portal absolute z-[1100] ${className}`.trim()}
    />,
    document.body
  );

export type { DatePickerPortalProps };
export { DatePickerPortal };
