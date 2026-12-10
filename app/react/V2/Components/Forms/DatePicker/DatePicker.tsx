/* eslint-disable react/no-multi-comp */
import React, { forwardRef } from 'react';
import loadable from '@loadable/component';
import { DatePickerProps } from './DatePickerComponent.js';
import { DateRangePickerProps } from './DateRangePickerComponent.js';

const DatePickerComponent = loadable(async () => {
  const { DatePickerComponent: Component } = await import(
    /* webpackChunkName: "LazyLoadDatePickerComponent" */ './DatePickerComponent.js'
  );
  return Component;
});

const DateRangePickerComponent = loadable(async () => {
  const { DateRangePickerComponent: Component } = await import(
    /* webpackChunkName: "LazyLoadDateRangePickerComponent" */ './DateRangePickerComponent.js'
  );
  return Component;
});

const DatePicker = forwardRef<HTMLInputElement | null, DatePickerProps>((props, ref) => (
  // eslint-disable-next-line react/jsx-props-no-spreading
  <DatePickerComponent {...props} ref={ref} />
));

const DateRangePicker = forwardRef<HTMLInputElement | null, DateRangePickerProps>((props, ref) => (
  // eslint-disable-next-line react/jsx-props-no-spreading
  <DateRangePickerComponent {...props} ref={ref} />
));

export { DatePicker, DateRangePicker };
