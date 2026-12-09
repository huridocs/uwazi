import React from 'react';
import { mount } from 'cypress/react';
import { Provider } from 'jotai';
import { DatePicker, DateRangePicker } from '#V2/Components/Forms/index.js';
import { ThemeProvider } from '#V2/theme/ThemeProvider.js';
import { getLuminance } from '#V2/utils/contrastColor.js';
import { getStore } from '#shared/atomStore/index.js';

const MAX_SELECTED_BG_LUMINANCE = 0.55;
const MIN_SELECTED_CONTRAST = 3;
const MIN_MID_RANGE_BG_LUMINANCE = 0.88;
const weekendColor = 'var(--color-theme-accent-emphasis)';

const visiblePicker = () => cy.get('body > .datepicker.active:not(.hidden)');
const visibleSelectedCells = () => visiblePicker().find('.datepicker-cell.selected');
const midRangeCells = () =>
  visiblePicker().find('.datepicker-cell.range:not(.selected):not(.range-start):not(.range-end)');

const mountThemed = (ui: React.ReactNode) => {
  mount(
    <Provider store={getStore()}>
      <ThemeProvider>
        <div style={{ padding: 24 }}>{ui}</div>
      </ThemeProvider>
    </Provider>
  );
};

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
    mountThemed(
      <DatePicker
        language="en"
        labelToday="Today"
        labelClear="Clear"
        id="selected-date"
        value={timestamp}
      />
    );

    cy.get('#selected-date').click();
    visibleSelectedCells().should('be.visible').and('contain', '2').then(assertSelectedCellVisible);
    cy.screenshot('datepicker-selected-day', { overwrite: true });
  });

  it('softens mid-range tint and keeps weekend text red', () => {
    const from = Date.UTC(2026, 11, 2);
    const to = Date.UTC(2026, 11, 29);
    mountThemed(
      <DateRangePicker
        id="selected-range"
        language="en"
        labelToday="Today"
        labelClear="Clear"
        from={from}
        to={to}
      />
    );

    cy.get('#selected-range-to').click();
    visibleSelectedCells()
      .should('have.length.at.least', 1)
      .and('contain', '29')
      .each($cell => {
        assertSelectedCellVisible($cell);
      });

    midRangeCells()
      .should('have.length.at.least', 1)
      .first()
      .then($cell => {
        const bgLum = getLuminance(window.getComputedStyle($cell[0]).backgroundColor);
        expect(bgLum, 'soft mid-range tint').to.be.at.least(MIN_MID_RANGE_BG_LUMINANCE);
      });

    midRangeCells()
      .filter('.uwazi-weekend')
      .should('have.length.at.least', 1)
      .first()
      .then($cell => {
        const actual = window.getComputedStyle($cell[0]).color;
        const picker = $cell[0].closest('.datepicker');
        if (!(picker instanceof HTMLElement)) {
          throw new Error('expected themed picker host');
        }
        const probe = document.createElement('span');
        probe.style.color = weekendColor;
        picker.appendChild(probe);
        const expected = window.getComputedStyle(probe).color;
        probe.remove();
        expect(actual, 'weekend text inside range').to.equal(expected);
      });

    cy.screenshot('daterange-selected-day', { overwrite: true });
  });
});
