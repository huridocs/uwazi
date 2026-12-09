import React from 'react';
import 'cypress-axe';
import { mount } from 'cypress/react';
import { DateRangePicker } from '#app/V2/Components/Forms/index.js';
import type { DateRangePickerProps } from '../DateRangePickerComponent.js';

const baseProps = {
  id: 'drp-test',
  language: 'es',
  labelToday: 'Hoy',
  labelClear: 'Limpiar',
  placeholderStart: 'Inicio',
  placeholderEnd: 'Fin',
} as const;

const Fixture = ({
  from,
  to,
  onFromDateSelected,
  onToDateSelected,
  onClear,
  dateFormat,
}: Pick<
  DateRangePickerProps,
  'from' | 'to' | 'onFromDateSelected' | 'onToDateSelected' | 'onClear' | 'dateFormat'
>) => (
  <div className="tw-container">
    <DateRangePicker
      id={baseProps.id}
      language={baseProps.language}
      labelToday={baseProps.labelToday}
      labelClear={baseProps.labelClear}
      placeholderStart={baseProps.placeholderStart}
      placeholderEnd={baseProps.placeholderEnd}
      from={from}
      to={to}
      onFromDateSelected={onFromDateSelected}
      onToDateSelected={onToDateSelected}
      onClear={onClear}
      dateFormat={dateFormat}
    />
  </div>
);

describe('DateRangePicker (V2 Forms)', () => {
  it('should be accessible', () => {
    cy.injectAxe();
    mount(<Fixture />);
    cy.checkA11y();
  });

  it('should accept and display timestamp values (default usage, no dateFormat)', () => {
    const fromTimestamp = 1698537600000; // Oct 29, 2023
    const toTimestamp = 1698624000000; // Oct 30, 2023

    mount(<Fixture from={fromTimestamp} to={toTimestamp} />);

    cy.get('#drp-test-from').should('exist');
    cy.get('#drp-test-to').should('exist');

    cy.get('#drp-test-from').click();
    cy.get('.datepicker').should('be.visible');
  });

  it('should fire callbacks with timestamps when dates are selected', () => {
    const onFromDateSelected = cy.stub().as('onFromDateSelected');
    const onToDateSelected = cy.stub().as('onToDateSelected');

    mount(<Fixture onFromDateSelected={onFromDateSelected} onToDateSelected={onToDateSelected} />);

    cy.get('#drp-test-from').click();

    cy.get('.datepicker').should('be.visible');
    cy.get('.days .day').contains('15').click({ force: true });

    cy.get('@onFromDateSelected').should('have.been.calledOnce');
    cy.get('@onFromDateSelected').its('args.0.0').should('be.a', 'number').and('be.gt', 0);
  });

  it('should select a day from the calendar', () => {
    const onFromDateSelected = cy.stub().as('onFromDateSelected');

    mount(<Fixture onFromDateSelected={onFromDateSelected} />);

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

    mount(<Fixture from={fromTimestamp} to={toTimestamp} onClear={onClear} />);

    cy.get('[data-testid="clear-field-button"]').first().click();

    cy.get('@onClear').should('have.been.calledWith', 'from');
  });

  it('should work with dateFormat prop when provided (exception case)', () => {
    const fromTimestamp = 1698537600000;
    const toTimestamp = 1698624000000;

    mount(<Fixture from={fromTimestamp} to={toTimestamp} dateFormat="yyyy-mm-dd" />);

    cy.get('#drp-test-from').should('exist');
    cy.get('#drp-test-to').should('exist');

    cy.get('#drp-test-from').click();
    cy.get('.datepicker').should('be.visible');
  });
});
