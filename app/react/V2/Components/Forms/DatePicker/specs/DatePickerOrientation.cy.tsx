import React from 'react';
import { mount } from 'cypress/react';
import { DatePicker } from '#V2/Components/Forms/index.js';

const chrome = {
  language: 'es',
  labelToday: 'Hoy',
  labelClear: 'Limpiar',
};

const visiblePicker = () => cy.get('body > .datepicker.active:not(.hidden) .datepicker-picker');

describe('DatePicker orientation (V2 Forms)', () => {
  it('opens down near the top of an overflow panel', () => {
    cy.viewport(1280, 720);
    mount(
      <div
        id="overflow-panel"
        style={{
          height: 720,
          overflow: 'auto',
          border: '1px solid var(--color-theme-border-primary)',
        }}
      >
        <div style={{ height: 1440, padding: 16 }}>
          <DatePicker
            language={chrome.language}
            labelToday={chrome.labelToday}
            labelClear={chrome.labelClear}
            id="top-date"
            placeholder="Top field"
          />
        </div>
      </div>
    );

    cy.get('#top-date').click();
    visiblePicker().should('be.visible');
    cy.get('#top-date').then($input => {
      const inputBottom = $input[0].getBoundingClientRect().bottom;
      visiblePicker().then($cal => {
        const rect = $cal[0].getBoundingClientRect();
        expect(rect.top, 'opens downward').to.be.gte(inputBottom - 8);
        expect(rect.top).to.be.lessThan(inputBottom + 40);
        expect(rect.bottom).to.be.lte(window.innerHeight + 1);
      });
    });
    cy.screenshot('datepicker-top-opens-down', { overwrite: true });
  });

  it('opens up when the field is fixed to the viewport bottom', () => {
    cy.viewport(1280, 720);
    mount(
      <div
        id="overflow-panel"
        style={{
          position: 'fixed',
          left: 16,
          right: 16,
          bottom: 8,
          overflow: 'auto',
          border: '1px solid var(--color-theme-border-primary)',
          background: 'var(--color-theme-bg-surface)',
          padding: 16,
        }}
      >
        <DatePicker
          language={chrome.language}
          labelToday={chrome.labelToday}
          labelClear={chrome.labelClear}
          id="bottom-date"
          placeholder="Bottom field"
        />
      </div>
    );

    cy.get('#bottom-date').should('be.visible').click();
    visiblePicker().should('be.visible');
    cy.get('#bottom-date').then($input => {
      const input = $input[0].getBoundingClientRect();
      visiblePicker().then($cal => {
        const rect = $cal[0].getBoundingClientRect();
        expect(input.bottom, 'field at viewport bottom').to.be.greaterThan(window.innerHeight - 80);
        expect(rect.bottom, 'opens upward').to.be.lte(input.top + 8);
        expect(rect.top).to.be.gte(0);
        expect(rect.bottom).to.be.lte(window.innerHeight + 1);
      });
    });
    cy.screenshot('datepicker-bottom-opens-up', { overwrite: true });
  });
});
