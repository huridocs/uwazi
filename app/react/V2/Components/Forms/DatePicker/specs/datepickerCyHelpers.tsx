import React, { type CSSProperties, type ReactNode } from 'react';
import { mount } from 'cypress/react';
import { Provider } from 'jotai';
import { ThemeProvider } from '#V2/theme/ThemeProvider.js';
import { getStore } from '#shared/atomStore/index.js';

const visiblePicker = () => cy.get('body > .datepicker.active:not(.hidden)');

const mountThemed = (ui: ReactNode, style?: CSSProperties) => {
  mount(
    <Provider store={getStore()}>
      <ThemeProvider style={style}>
        <div style={{ padding: 24 }}>{ui}</div>
      </ThemeProvider>
    </Provider>
  );
};

export { mountThemed, visiblePicker };
