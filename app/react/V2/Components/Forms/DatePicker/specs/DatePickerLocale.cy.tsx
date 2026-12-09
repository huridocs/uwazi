import React from 'react';
import { mount } from 'cypress/react';
import { Provider } from 'jotai';
import { DatePicker } from '#V2/Components/Forms/index.js';
import { localeAtom, settingsAtom, translationsAtom } from '#V2/atoms/index.js';
import { getStore } from '#shared/atomStore/index.js';

const spanishTranslations = [
  {
    locale: 'es',
    contexts: [
      {
        id: 'System',
        label: 'System',
        values: {
          Clear: 'Limpiar',
          Today: 'Hoy',
          Months: 'Meses',
        },
      },
    ],
  },
];

describe('DatePicker locale (V2 Forms)', () => {
  const atomStore = getStore();

  beforeEach(() => {
    atomStore.set(localeAtom, 'es');
    atomStore.set(settingsAtom, { dateFormat: 'dd/MM/yyyy', languages: [] });
    atomStore.set(translationsAtom, spanishTranslations);
  });

  it('localizes month title and Clear label for Spanish UI locale', () => {
    mount(
      <Provider store={atomStore}>
        <div style={{ padding: 24 }}>
          <DatePicker id="locale-date" value={Date.UTC(2026, 11, 2)} />
        </div>
      </Provider>
    );

    cy.get('#locale-date').click();
    cy.get('body > .datepicker.active:not(.hidden)').should('be.visible');
    cy.get('body > .datepicker.active:not(.hidden) .view-switch').should($el => {
      expect($el.text().toLowerCase()).to.include('diciembre');
    });
    cy.get('body > .datepicker.active:not(.hidden) .clear-btn').should('contain', 'Limpiar');
    cy.get('body > .datepicker.active:not(.hidden) .days-of-week .dow')
      .first()
      .should($el => {
        expect($el.text().toLowerCase()).to.match(/l|lu/);
      });
    cy.screenshot('datepicker-locale-es', { overwrite: true });
  });
});
