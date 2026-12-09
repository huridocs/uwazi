import React from 'react';
import { mount } from 'cypress/react';
import { DatePicker, DateRangePicker } from '#V2/Components/Forms/index.js';
import { getLuminance } from '#V2/utils/contrastColor.js';

const MAX_SELECTED_BG_LUMINANCE = 0.55;
const MIN_SELECTED_CONTRAST = 3;

const visibleSelectedCells = () =>
  cy.get('body > .datepicker.active:not(.hidden) .datepicker-cell.selected');

const assertSelectedCellVisible = ($cell: JQuery<HTMLElement>) => {
  const el = $cell[0];
  const styles = window.getComputedStyle(el);
  const bg = styles.backgroundColor;
  const color = styles.color;
  expect(bg, 'selected background').to.not.equal('rgba(0, 0, 0, 0)');
  expect(bg, 'selected background').to.not.equal('transparent');
  expect(el.textContent?.trim().length ?? 0, 'selected label').to.be.greaterThan(0);
  const bgLum = getLuminance(bg);
  const fgLum = getLuminance(color);
  expect(bgLum, `selected bg luminance for ${bg}`).to.be.lessThan(MAX_SELECTED_BG_LUMINANCE);
  const lighter = Math.max(bgLum, fgLum);
  const darker = Math.min(bgLum, fgLum);
  expect((lighter + 0.05) / (darker + 0.05), `contrast ${bg} vs ${color}`).to.be.at.least(
    MIN_SELECTED_CONTRAST
  );
};

describe('DatePicker selected styles (V2 Forms)', () => {
  it('keeps selected day background and text visible on DatePicker', () => {
    const timestamp = Date.UTC(2026, 11, 2);
    mount(
      <div style={{ padding: 24 }}>
        <DatePicker
          language="en"
          labelToday="Today"
          labelClear="Clear"
          id="selected-date"
          value={timestamp}
        />
      </div>
    );

    cy.get('#selected-date').click();
    visibleSelectedCells().should('be.visible').and('contain', '2').then(assertSelectedCellVisible);
    cy.screenshot('datepicker-selected-day', { overwrite: true });
  });

  it('keeps selected day background and text visible on DateRangePicker', () => {
    const from = Date.UTC(2026, 11, 2);
    const to = Date.UTC(2026, 11, 29);
    mount(
      <div style={{ padding: 24 }}>
        <DateRangePicker
          id="selected-range"
          language="en"
          labelToday="Today"
          labelClear="Clear"
          from={from}
          to={to}
        />
      </div>
    );

    cy.get('#selected-range-to').click();
    visibleSelectedCells()
      .should('have.length.at.least', 1)
      .and('contain', '29')
      .each($cell => {
        assertSelectedCellVisible($cell);
      });
    cy.screenshot('daterange-selected-day', { overwrite: true });
  });
});
