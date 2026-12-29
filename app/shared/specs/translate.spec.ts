import translate, { applyTranslationParams } from '../translate.js';

describe('applyTranslationParams', () => {
  it('replaces double-brace placeholders with params values', () => {
    expect(applyTranslationParams('Hola {{name}}, bienvenido!', { name: 'Juan' })).toBe(
      'Hola Juan, bienvenido!'
    );
  });

  it('replaces multiple placeholders', () => {
    expect(applyTranslationParams('{{greeting}} {{name}}', { greeting: 'Hola', name: 'Ana' })).toBe(
      'Hola Ana'
    );
  });

  it('leaves missing placeholders unchanged', () => {
    expect(applyTranslationParams('Hola {{name}}, {{title}}!', { name: 'Juan' })).toBe(
      'Hola Juan, {{title}}!'
    );
  });

  it('leaves placeholders with null or undefined values unchanged', () => {
    expect(applyTranslationParams('A {{a}} B {{b}}', { a: null, b: undefined })).toBe(
      'A {{a}} B {{b}}'
    );
  });

  it('stringifies non-string values', () => {
    expect(applyTranslationParams('Page {{n}}', { n: 3 })).toBe('Page 3');
  });

  it('returns the original text when params are omitted', () => {
    expect(applyTranslationParams('Hola {{name}}')).toBe('Hola {{name}}');
  });

  it('returns the original text when text is empty', () => {
    expect(applyTranslationParams('', { name: 'Juan' })).toBe('');
  });
});

describe('translate', () => {
  it('still returns the context value without interpolating', () => {
    const context = { values: { welcome: 'Hola {{name}}' } };
    expect(translate(context, 'welcome', 'Hello {{name}}')).toBe('Hola {{name}}');
  });
});
