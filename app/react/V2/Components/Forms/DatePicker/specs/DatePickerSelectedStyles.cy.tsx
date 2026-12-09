import React from 'react';
import { mount } from 'cypress/react';
import { DatePicker, DateRangePicker } from '#V2/Components/Forms/index.js';

const rgb = (value: string) => {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  expect(match, `parse ${value}`).to.not.equal(null);
  return match
    ? ([Number(match[1]), Number(match[2]), Number(match[3])] as const)
    : ([0, 0, 0] as const);
};

const assertSelectedCellVisible = ($cell: JQuery<HTMLElement>) => {
  const el = $cell[0];
  const styles = window.getComputedStyle(el);
  const bg = styles.backgroundColor;
  const color = styles.color;
  expect(bg, 'selected background').to.not.equal('rgba(0, 0, 0, 0)');
  expect(bg, 'selected background').to.not.equal('transparent');
  expect(el.textContent?.trim().length ?? 0, 'selected label').to.be.greaterThan(0);
  const [br, bgG, bb] = rgb(bg);
  const [fr, fg, fb] = rgb(color);
  const bgLum = (br + bgG + bb) / 3;
  expect(bgLum, `selected bg luminance for ${bg}`).to.be.lessThan(220);
  const contrast = Math.abs(br - fr) + Math.abs(bgG - fg) + Math.abs(bb - fb);
  expect(contrast, `contrast between ${bg} and ${color}`).to.be.greaterThan(120);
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
    cy.get('body > .datepicker.active:not(.hidden) .datepicker-cell.selected')
      .should('be.visible')
      .and('contain', '2')
      .then(assertSelectedCellVisible);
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
    cy.get('body > .datepicker.active:not(.hidden) .datepicker-cell.selected')
      .should('have.length.at.least', 1)
      .each($cell => {
        assertSelectedCellVisible($cell);
      });
    cy.get('body > .datepicker.active:not(.hidden) .datepicker-cell.selected').contains('29');
    cy.screenshot('daterange-selected-day', { overwrite: true });
  });
});
