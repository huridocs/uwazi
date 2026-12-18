/**
 * @jest-environment jsdom
 */
import { ApiClientEventBus } from '#shared/apiClient/index.js';
import { buildApiError, normalizeHttpErrorBody } from '#shared/apiClient/normalizeError.js';
import { createNotificationPolicy } from '../policies.js';

const spanish: Record<string, string> = {
  'user.not_found': 'Usuario {id} no encontrado',
  'page.version_conflict': 'La página {id} cambió',
  'validation_error.invalid_date': 'debe ser una fecha ({format})',
  'validation_error.required': "falta la propiedad obligatoria '{property}'",
};

jest.mock('#app/I18N/index.js', () => ({
  t: (_context: string, key: string, text?: string | null) => spanish[key] ?? text ?? key,
}));

const errorFrom = (status: number, body: Record<string, unknown>) =>
  buildApiError(
    normalizeHttpErrorBody({ body, status, statusText: 'Error', contentType: 'application/json' })
  );

const notified = (status: number, body: Record<string, unknown>) => {
  const eventBus = new ApiClientEventBus();
  const notify = jest.fn();
  createNotificationPolicy(eventBus, notify);
  eventBus.emit({ type: 'request:error', id: 'request', error: errorFrom(status, body) });
  return notify.mock.calls[0][0];
};

describe('createNotificationPolicy', () => {
  it('should title the notification with the translated contract text', () => {
    expect(
      notified(400, {
        error: 'User abc not found',
        prettyMessage: 'User abc not found',
        type: 'user.not_found',
        message: 'User {id} not found',
        params: { id: 'abc' },
      })
    ).toEqual({ type: 'error', title: 'Usuario abc no encontrado' });
  });

  it('should title a conflict with its translated text', () => {
    expect(
      notified(409, {
        error: 'The page abc changed',
        prettyMessage: 'The page abc changed',
        type: 'page.version_conflict',
        message: 'The page {id} changed',
        params: { id: 'abc' },
      })
    ).toMatchObject({ type: 'warning', title: 'La página abc cambió' });
  });

  it('should put translated validation sub-errors in the details', () => {
    expect(
      notified(422, {
        error: 'validation failed',
        prettyMessage: 'validation failed\nbody.date: must be a date (YYYY-MM-DD)',
        type: 'validation_error',
        errors: [
          {
            type: 'invalid_date',
            message: 'must be a date ({format})',
            params: { format: 'YYYY-MM-DD' },
            pointer: 'body.date',
          },
          {
            type: 'required',
            message: "must have required property '{property}'",
            params: { property: 'title' },
            pointer: '',
          },
        ],
      })
    ).toEqual({
      type: 'error',
      title: 'An error occurred',
      details: "debe ser una fecha (YYYY-MM-DD)\nfalta la propiedad obligatoria 'title'",
    });
  });

  it('should keep the English text of an error outside the contract', () => {
    expect(notified(400, { error: 'cannot process', prettyMessage: 'cannot process' })).toEqual({
      type: 'error',
      title: 'An error occurred',
      details: 'cannot process',
    });
  });
});
