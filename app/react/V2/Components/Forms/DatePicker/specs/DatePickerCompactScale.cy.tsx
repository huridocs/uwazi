import React from 'react';
import { mount } from 'cypress/react';
import { Provider } from 'jotai';
import { DatePicker } from '#V2/Components/Forms/index.js';
import { ThemeProvider } from '#V2/theme/ThemeProvider.js';
import { getStore } from '#shared/atomStore/index.js';

const visiblePicker = () => cy.get('body > .datepicker.active:not(.hidden)');

const mountThemed = (ui: React.ReactNode) => {
  mount(
    <Provider store={getStore()}>
      <ThemeProvider>
        <div style={{ padding: 24 }}>{ui}</div>
      </ThemeProvider>
    </Provider>
  );
};

describe('DatePicker compact scale (V2 Forms)', () => {
  it('uses compact text-xs / normal-weight day cells and weekday headers', () => {
    mountThemed(
      <DatePicker
        id="compact-date"
        language="en"
        labelToday="Today"
        labelClear="Clear"
        value={Date.UTC(2026, 11, 9)}
      />
    );

    cy.get('#compact-date').click();
    visiblePicker().should('be.visible');

    visiblePicker()
      .find('.datepicker-cell.day:not(.prev):not(.next)')
      .contains('15')
      .should($cell => {
        const styles = window.getComputedStyle($cell[0]);
        expect(parseFloat(styles.fontSize), 'day font-size').to.be.at.most(13);
        expect(parseInt(styles.fontWeight, 10), 'day font-weight').to.be.at.most(500);
        expect(parseFloat(styles.lineHeight), 'day line-height').to.be.at.most(26);
      });

    visiblePicker()
      .find('.days-of-week .dow')
      .first()
      .should($dow => {
        const styles = window.getComputedStyle($dow[0]);
        expect(parseFloat(styles.fontSize), 'dow font-size').to.be.at.most(13);
        expect(parseInt(styles.fontWeight, 10), 'dow font-weight').to.be.at.most(500);
      });

    visiblePicker()
      .find('.datepicker-grid')
      .should($grid => {
        expect(parseFloat(window.getComputedStyle($grid[0]).width), 'grid width').to.be.at.most(240);
      });

    cy.screenshot('datepicker-compact-scale', { overwrite: true });
  });
});
