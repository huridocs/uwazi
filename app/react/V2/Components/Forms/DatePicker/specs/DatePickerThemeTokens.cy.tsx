import React, { type CSSProperties } from 'react';
import { DatePicker, DateRangePicker } from '#V2/Components/Forms/index.js';
import { mountThemed, visiblePicker } from './datepickerCyHelpers.js';

const SELECTED_BG = 'rgb(16, 185, 129)';
const WEEKEND_FG = 'rgb(37, 99, 235)';

const themeOverrides = {
  '--color-theme-action-primary': SELECTED_BG,
  '--color-theme-action-primary-fg': 'rgb(255, 255, 255)',
  '--color-theme-accent-emphasis': WEEKEND_FG,
} as CSSProperties;

describe('DatePicker theme tokens (V2 Forms)', () => {
  it('follows overridden theme variables for selected cell and weekend color', () => {
    const from = Date.UTC(2026, 11, 2);
    const to = Date.UTC(2026, 11, 29);
    mountThemed(
      <DateRangePicker
        id="theme-range"
        language="en"
        labelToday="Today"
        labelClear="Clear"
        from={from}
        to={to}
      />,
      themeOverrides
    );

    cy.get('#theme-range-to').click();
    visiblePicker().should('be.visible');

    visiblePicker()
      .find('.datepicker-cell.selected')
      .contains('29')
      .should($cell => {
        expect(window.getComputedStyle($cell[0]).backgroundColor).to.equal(SELECTED_BG);
      });

    visiblePicker()
      .find('.datepicker-cell.uwazi-weekend:not(.selected):not(.range-start):not(.range-end)')
      .first()
      .should($cell => {
        expect(window.getComputedStyle($cell[0]).color).to.equal(WEEKEND_FG);
      });

    cy.screenshot('datepicker-theme-tokens', { overwrite: true });
  });

  it('copies theme scope onto the body-mounted calendar shell', () => {
    mountThemed(
      <DatePicker
        id="theme-date"
        language="en"
        labelToday="Today"
        labelClear="Clear"
        value={Date.UTC(2026, 11, 2)}
      />,
      themeOverrides
    );

    cy.get('#theme-date').click();
    visiblePicker()
      .should('be.visible')
      .and($picker => {
        expect($picker[0].style.getPropertyValue('--color-theme-action-primary').trim()).to.equal(
          SELECTED_BG
        );
        expect($picker[0].style.getPropertyValue('--color-theme-accent-emphasis').trim()).to.equal(
          WEEKEND_FG
        );
      });
  });
});
