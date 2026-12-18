import { FieldPointer } from '../FieldPointer.js';

describe('FieldPointer', () => {
  it.each([
    ['/body/date', 'body.date'],
    ['/values/0/label', 'values.0.label'],
    ['/a~1b/c~0d', 'a/b.c~d'],
    ['', ''],
  ])('should read the JSON Pointer %j as %j', (jsonPointer, pointer) => {
    expect(FieldPointer.fromJsonPointer(jsonPointer)).toBe(pointer);
  });

  it('should join a validator path with dots', () => {
    expect(FieldPointer.fromPath(['values', 0, 'label'])).toBe('values.0.label');
    expect(FieldPointer.fromPath([])).toBe('');
  });

  it.each([
    ['body.date', '/body/date'],
    ['a/b.c~d', '/a~1b/c~0d'],
    ['', ''],
  ])('should write %j as the JSON Pointer %j', (pointer, jsonPointer) => {
    expect(FieldPointer.toJsonPointer(pointer)).toBe(jsonPointer);
  });
});
