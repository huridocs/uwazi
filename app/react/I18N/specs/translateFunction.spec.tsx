/**
 * @jest-environment jsdom
 */
import React from 'react';
import { Provider } from 'jotai';
import { act, render, RenderResult } from '@testing-library/react';
import { getStore } from '#shared/atomStore/index.js';

import { localeAtom, translationsAtom } from '#V2/atoms/index.js';
import { socket } from '#app/socket.js';
import '#app/App/sockets.js';
import { t } from '../translateFunction.js';
import { translations } from './fixtures.js';

describe('t function', () => {
  const atomStore = getStore();

  let renderResult: RenderResult;
  let locale = 'es';

  const renderEnvironment = (...args: typeof t.arguments) => {
    renderResult = render(<Provider store={atomStore}>{t(...args)}</Provider>);
  };

  beforeEach(() => {
    // Clone so socket handlers that mutate contexts in place cannot poison later tests.
    atomStore.set(translationsAtom, JSON.parse(JSON.stringify(translations)));
    atomStore.set(localeAtom, locale);
    locale = 'es';
  });

  it('should return the translation component with the translated text and not subscribe to the store', () => {
    renderEnvironment(
      'System',
      'confirmDeleteDocument',
      'Are you sure you want to delete this document?'
    );
    expect(
      renderResult.getByText('¿Esta seguro que quiere borrar este documento?')
    ).toBeInTheDocument();
  });

  describe('no component', () => {
    it('should return the translated string', () => {
      renderEnvironment(
        'System',
        'confirmDeleteDocument',
        'Are you sure you want to delete this document?',
        false
      );
      expect(
        renderResult.getByText('¿Esta seguro que quiere borrar este documento?')
      ).toBeInTheDocument();
    });

    it('should update translation when the atom is updated partially from the socket', async () => {
      const result = render(
        <Provider store={atomStore}>
          {t(
            'System',
            'confirmDeleteDocument',
            'Are you sure you want to delete this document?',
            true
          )}
        </Provider>
      );

      expect(
        result.getByText('¿Esta seguro que quiere borrar este documento?')
      ).toBeInTheDocument();

      const translation = {
        locale: 'es',
        contexts: [
          {
            id: 'System',
            label: 'System',
            values: {
              Search: 'Buscar',
              confirmDeleteDocument: '¿CONFIRMA ELIMINACION?',
            },
          },
        ],
      };

      await act(async () => {
        //@ts-ignore accessing internal _callbacks for testing purposes
        socket._callbacks.$translationsChange[0](translation);
      });

      await act(async () => {
        expect(result.getByText('¿CONFIRMA ELIMINACION?')).toBeInTheDocument();
      });
    });

    it('should update translation when the atom is updated fully from the socket', async () => {
      const result = render(
        <Provider store={atomStore}> {t('System', 'Search', 'Search', true)}</Provider>
      );

      expect(result.getByText('Buscar')).toBeInTheDocument();

      const translationKeysChangeArguments = [
        {
          language: 'es',
          value: 'Busqueda',
          key: 'Search',
          context: {
            id: 'System',
            label: 'System',
          },
        },
      ];

      await act(async () => {
        //@ts-ignore accessing internal _callbacks for testing purposes
        socket._callbacks.$translationKeysChange[0](translationKeysChangeArguments);
      });

      await act(async () => {
        expect(result.getByText('Busqueda')).toBeInTheDocument();
      });
    });
  });

  describe('when there is no translation', () => {
    it('should return the default text', () => {
      renderEnvironment(
        'System',
        'confirmDeleteEntity',
        'Are you sure you want to delete this entity?',
        false
      );
      expect(
        renderResult.getByText('Are you sure you want to delete this entity?')
      ).toBeInTheDocument();
    });
  });

  describe('only passing context and key', () => {
    it('should use it as default text', () => {
      renderEnvironment('System', 'not translated', undefined, false);
      expect(renderResult.getByText('not translated')).toBeInTheDocument();
    });
  });

  describe('params interpolation', () => {
    it('should interpolate params when returning a component', () => {
      renderEnvironment('System', 'welcomeName', 'Hello {{name}}, welcome!', true, undefined, {
        name: 'Juan',
      });
      expect(renderResult.getByText('Hola Juan, bienvenido!')).toBeInTheDocument();
    });

    it('should interpolate params when returning a string', () => {
      const result = t('System', 'welcomeName', 'Hello {{name}}, welcome!', false, undefined, {
        name: 'Ana',
      });
      expect(result).toBe('Hola Ana, bienvenido!');
    });

    it('should leave missing placeholders unchanged', () => {
      const result = t('System', 'welcomeName', 'Hello {{name}}, welcome!', false, undefined, {});
      expect(result).toBe('Hola {{name}}, bienvenido!');
    });
  });

  describe('when no context', () => {
    it('should throw an error', () => {
      spyOn(console, 'warn');
      renderEnvironment(
        undefined,
        'confirmDeleteEntity',
        'Are you sure you want to delete this entity?',
        false
      );
      //eslint-disable-next-line no-console
      expect(console.warn).toHaveBeenCalled();
    });
  });
});
