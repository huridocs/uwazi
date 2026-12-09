import React from 'react';
import 'cypress-axe';
import { mount } from 'cypress/react';
import { DateRangePicker } from '#app/V2/Components/Forms/index.js';

describe('DateRangePicker (V2 Forms)', () => {
  const defaultProps = {
    id: 'drp-test',
    language: 'es',
    labelToday: 'Hoy',
    labelClear: 'Limpiar',
    placeholderStart: 'Inicio',
    placeholderEnd: 'Fin',
  };

  it('should be accessible', () => {
    cy.injectAxe();
    mount(
      <div className="tw-container">
        <DateRangePicker {...defaultProps} />
      </div>
    );
    cy.checkA11y();
  });

  it('should accept and display timestamp values (default usage, no dateFormat)', () => {
    const fromTimestamp = 1698537600000; // Oct 29, 2023
    const toTimestamp = 1698624000000; // Oct 30, 2023

    mount(
      <div className="tw-container">
        <DateRangePicker {...defaultProps} from={fromTimestamp} to={toTimestamp} />
      </div>
    );

    cy.get('#drp-test-from').should('exist');
    cy.get('#drp-test-to').should('exist');

    cy.get('#drp-test-from').click();
    cy.get('.datepicker').should('be.visible');
  });

  it('should fire callbacks with timestamps when dates are selected', () => {
    const onFromDateSelected = cy.stub().as('onFromDateSelected');
    const onToDateSelected = cy.stub().as('onToDateSelected');

    mount(
      <div className="tw-container">
        <DateRangePicker
          {...defaultProps}
          onFromDateSelected={onFromDateSelected}
          onToDateSelected={onToDateSelected}
        />
      </div>
    );

    cy.get('#drp-test-from').click();

    cy.get('.datepicker').should('be.visible');
    cy.get('.days .day').contains('15').click({ force: true });

    cy.get('@onFromDateSelected').should('have.been.calledOnce');
    cy.get('@onFromDateSelected').its('args.0.0').should('be.a', 'number').and('be.gt', 0);
  });

  it('should select a day from the calendar', () => {
    const onFromDateSelected = cy.stub().as('onFromDateSelected');

    mount(
      <div className="tw-container">
        <DateRangePicker {...defaultProps} onFromDateSelected={onFromDateSelected} />
      </div>
    );

    cy.get('#drp-test-from').click();
    cy.get('body > .datepicker.active:not(.hidden)').should('be.visible');
    cy.get('body > .datepicker.active:not(.hidden) .datepicker-cell.day:not(.prev):not(.next)')
      .first()
      .click({ force: true });
    cy.get('@onFromDateSelected').should('have.been.called');
  });

  it('should clear dates using clear buttons', () => {
    const onClear = cy.stub().as('onClear');
    const fromTimestamp = 1698537600000;
    const toTimestamp = 1698624000000;

    mount(
      <div className="tw-container">
        <DateRangePicker
          {...defaultProps}
          from={fromTimestamp}
          to={toTimestamp}
          onClear={onClear}
        />
      </div>
    );

    cy.get('[data-testid="clear-field-button"]').first().click();

    cy.get('@onClear').should('have.been.calledWith', 'from');
  });

  it('should work with dateFormat prop when provided (exception case)', () => {
    const fromTimestamp = 1698537600000;
    const toTimestamp = 1698624000000;

    mount(
      <div className="tw-container">
        <DateRangePicker
          {...defaultProps}
          from={fromTimestamp}
          to={toTimestamp}
          dateFormat="yyyy-mm-dd"
        />
      </div>
    );

    cy.get('#drp-test-from').should('exist');
    cy.get('#drp-test-to').should('exist');

    cy.get('#drp-test-from').click();
    cy.get('.datepicker').should('be.visible');
  });
});
