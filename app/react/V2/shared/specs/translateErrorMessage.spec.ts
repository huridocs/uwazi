import {
  formatContractErrorNotification,
  translateErrorMessage,
} from '../translateErrorMessage.js';

const spanish: Record<string, string> = {
  'user.duplicated_user': 'El nombre de usuario "{username}" ya existe',
  'validation_error.invalid_date': 'debe ser una fecha ({format})',
  'validation_error.required': "falta la propiedad obligatoria '{property}'",
  propertyNotTranslatable:
    'La propiedad "{property}" no es traducible; envíala con los valores del idioma destino, no bajo "{language}".',
};

const translate = (key: string, text: string) => spanish[key] ?? text;

describe('translateErrorMessage', () => {
  it('should translate by type and fill in params', () => {
    expect(
      translateErrorMessage(
        {
          type: 'user.duplicated_user',
          message: 'The username "{username}" already exists',
          params: { username: 'joao' },
        },
        translate
      )
    ).toBe('El nombre de usuario "joao" ya existe');
  });

  it('should return undefined when the contract text is missing', () => {
    expect(translateErrorMessage({ type: 'user.duplicated_user' }, translate)).toBeUndefined();
  });
});

describe('formatContractErrorNotification', () => {
  it('should put the translated main message in the title', () => {
    expect(
      formatContractErrorNotification(
        {
          type: 'user.duplicated_user',
          message: 'The username "{username}" already exists',
          params: { username: 'joao' },
        },
        translate
      )
    ).toEqual({ title: 'El nombre de usuario "joao" ya existe' });
  });

  it('should translate sub-errors under validation_error.<type>', () => {
    expect(
      formatContractErrorNotification(
        {
          type: 'validation_error',
          errors: [
            {
              type: 'invalid_date',
              message: 'must be a date ({format})',
              params: { format: 'YYYY-MM-DD' },
            },
            {
              type: 'required',
              message: "must have required property '{property}'",
              params: { property: 'title' },
            },
          ],
        },
        translate
      )
    ).toEqual({
      details: "debe ser una fecha (YYYY-MM-DD)\nfalta la propiedad obligatoria 'title'",
    });
  });

  it('should fall back to the bare field type when validation_error.<type> is missing', () => {
    expect(
      formatContractErrorNotification(
        {
          type: 'validation_error',
          errors: [
            {
              type: 'propertyNotTranslatable',
              message:
                'Property "{property}" is not translatable; send it with the target language values, not under "{language}".',
              params: { property: 'title', language: 'es' },
            },
          ],
        },
        translate
      )
    ).toEqual({
      details:
        'La propiedad "title" no es traducible; envíala con los valores del idioma destino, no bajo "es".',
    });
  });

  it('should return undefined when there is nothing to translate', () => {
    expect(formatContractErrorNotification({}, translate)).toBeUndefined();
  });
});
