/**
 * @jest-environment node
 */
import { datePickerOptionsByLocale, validateLocale } from '../datePickerLocale.js';

describe('datePickerOptionsByLocale', () => {
  it('registers Sunday-first weekday arrays and Monday weekStart for es', () => {
    const options = datePickerOptionsByLocale('es', {
      today: 'Hoy',
      clear: 'Limpiar',
      monthsTitle: 'Meses',
    });
    expect(options.weekStart).toBe(1);
    expect(options.days[0].toLowerCase()).toContain('domingo');
    expect(options.days[1].toLowerCase()).toContain('lunes');
    expect(options.months[11].toLowerCase()).toContain('diciembre');
    expect(options.today).toBe('Hoy');
    expect(options.clear).toBe('Limpiar');
    expect(options.monthsTitle).toBe('Meses');
  });

  it('uses Sunday weekStart for en', () => {
    const options = datePickerOptionsByLocale('en', {
      today: 'Today',
      clear: 'Clear',
      monthsTitle: 'Months',
    });
    expect(options.weekStart).toBe(0);
    expect(options.days[0].toLowerCase()).toContain('sunday');
  });
});

describe('validateLocale', () => {
  it('keeps supported locales and falls back to en for invalid tags', () => {
    expect(validateLocale('es')).toBe('es');
    expect(validateLocale('not a locale!!')).toBe('en');
  });
});
