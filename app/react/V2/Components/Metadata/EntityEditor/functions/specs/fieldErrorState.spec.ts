/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render } from '@testing-library/react';
import { Translate } from '#app/I18N/index.js';
import { EntityFieldError, getFieldErrorState } from '../fieldErrorState.js';

describe('getFieldErrorState', () => {
  it('returns no error state when field has no error', () => {
    expect(getFieldErrorState({})).toEqual({ showError: false, message: undefined });
  });

  it('returns showError and message for required errors', () => {
    const state = getFieldErrorState({ error: { type: 'required', message: '' } });
    expect(state.showError).toBe(true);
    expect(state.message).toBeTruthy();
  });

  it('returns showError and custom message for validate errors', () => {
    const state = getFieldErrorState({ error: { type: 'validate', message: 'Invalid range' } });
    expect(state.showError).toBe(true);
    expect(state.message).toEqual(React.createElement(Translate, null, 'Invalid range'));
  });
});

describe('EntityFieldError', () => {
  it('mounts the 16px line when the error is empty', () => {
    const { container } = render(React.createElement(EntityFieldError, { showError: false }));
    const line = container.querySelector('[data-field-message]');
    expect(line).toHaveClass('min-h-4', 'text-meta', 'leading-4', 'text-seal');
    expect(line).toBeEmptyDOMElement();
  });

  it('fills that line when the error has a message', () => {
    const { container } = render(
      React.createElement(EntityFieldError, { showError: true, message: 'Invalid range' })
    );
    const line = container.querySelector('[data-field-message]');
    expect(container.querySelectorAll('p')).toHaveLength(1);
    expect(line).toHaveTextContent('Invalid range');
    expect(line?.children).toHaveLength(0);
  });
});
