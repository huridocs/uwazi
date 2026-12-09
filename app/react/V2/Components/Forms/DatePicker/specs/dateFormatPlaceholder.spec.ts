/**
 * @jest-environment node
 */
import { dateFormatPlaceholder } from '../dateFormatPlaceholder.js';

describe('dateFormatPlaceholder', () => {
  it('spaces separators and lowercases tokens', () => {
    expect(dateFormatPlaceholder('dd/MM/yyyy')).toBe('dd / mm / yyyy');
    expect(dateFormatPlaceholder('MM-dd-yyyy')).toBe('mm - dd - yyyy');
    expect(dateFormatPlaceholder('YYYY.MM.DD')).toBe('yyyy . mm . dd');
  });
});
