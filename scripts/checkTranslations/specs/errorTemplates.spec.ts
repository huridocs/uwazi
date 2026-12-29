import { extractUsages } from '../extractUsages.js';

const file = 'packages/things/errors.ts';

const pairs = (source: string) =>
  extractUsages(source, file)
    .filter(usage => usage.kind === 'error-template')
    .map(({ key, text }) => [key, text]);

const withoutCode = (source: string) =>
  extractUsages(source, file)
    .filter(usage => usage.kind === 'error-template-without-code')
    .map(usage => usage.text);

describe('error templates', () => {
  it('extracts the code of an ApplicationError as the key and its template as the English text', () => {
    const usages = extractUsages(
      `import { ApplicationError } from '#errors';
       export class ThingMissing extends ApplicationError<{ name: string }> {
         constructor(name: string) {
           super({ code: 'thing.missing', template: 'Thing "{name}" not found', params: { name } });
         }
       }`,
      file
    );

    expect(usages).toEqual([
      expect.objectContaining({
        kind: 'error-template',
        key: 'thing.missing',
        text: 'Thing "{name}" not found',
        translated: true,
        fixable: false,
      }),
    ]);
  });

  it('extracts every pair a class can pick from', () => {
    expect(
      pairs(`import { ApplicationError } from '#errors';
        class Conflict extends ApplicationError {
          constructor({ code, template }) { super({ code, template }); }
          static first() { return new Conflict({ code: 'conflict.first', template: 'First text' }); }
          private static describe(a) {
            return a
              ? { code: 'conflict.second', template: 'Second text' }
              : { code: 'conflict.third', template: 'Third text' };
          }
        }`)
    ).toEqual([
      ['conflict.first', 'First text'],
      ['conflict.second', 'Second text'],
      ['conflict.third', 'Third text'],
    ]);
  });

  it('extracts the type of a ValidationError field as its key', () => {
    expect(
      pairs(`import { ValidationError } from '#errors';
        class NameTaken extends ValidationError {
          constructor() { super([{ pointer: '', type: 'thing.name_taken', template: 'The name is taken' }]); }
        }
        throw new ValidationError([{ pointer: 'a', type: 'thing.not_a_date', template: 'must be a date' }]);`)
    ).toEqual([
      ['thing.name_taken', 'The name is taken'],
      ['thing.not_a_date', 'must be a date'],
    ]);
  });

  it('resolves a code taken from a string enum declared in the same file', () => {
    expect(
      pairs(`import { ApplicationError } from '#errors';
        export enum ThingCode { MISSING = 'thing.missing' }
        class ThingError extends ApplicationError {
          static missing() { return new ThingError({ code: ThingCode.MISSING, template: 'Thing not found' }); }
        }`)
    ).toEqual([['thing.missing', 'Thing not found']]);
  });

  it('reports a template whose code is not a literal next to it', () => {
    expect(
      withoutCode(`import { ApplicationError } from '#errors';
        const code = 'thing.computed';
        class ThingError extends ApplicationError {
          constructor({ template }) { super({ code: 'thing.error', template }); }
          static shared() { return new ThingError({ template: 'No code here' }); }
          static computed() { return new ThingError({ code, template: 'Code from a variable' }); }
        }`)
    ).toEqual(['No code here', 'Code from a variable']);
  });

  it('extracts the template of a class that reaches #errors through a parent in the same file', () => {
    expect(
      pairs(`import { ApplicationError } from '#errors';
        abstract class ThingError extends ApplicationError {}
        class ThingBroken extends ThingError {
          constructor() { super({ code: 'thing.broken', template: 'The thing is broken' }); }
        }
        class Unrelated extends Error {
          constructor() { super({ code: 'x', template: 'Not ours' }); }
        }`)
    ).toEqual([['thing.broken', 'The thing is broken']]);
  });

  it('skips a class tagged @untranslated, exported or not', () => {
    expect(
      extractUsages(
        `import { ApplicationError } from '#errors';
        /** Job only. @untranslated */
        class Internal extends ApplicationError {
          constructor() { super({ code: 'a', template: 'Internal text' }); }
        }
        /** @untranslated */
        export class Exported extends ApplicationError {
          constructor({ template }) { super({ template }); }
          static one() { return new Exported({ template: 'Exported text' }); }
        }`,
        file
      )
    ).toEqual([]);
  });

  it('ignores a `template` that is not the text of an #errors error', () => {
    expect(
      extractUsages(
        `import { ValidationError } from 'ajv';
        const entity = { template: 'Some template' };
        throw new ValidationError([{ type: 'x', template: 'Not ours' }]);`,
        file
      )
    ).toEqual([]);
  });
});
