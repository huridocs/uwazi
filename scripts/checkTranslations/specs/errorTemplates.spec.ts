import { extractUsages } from '../extractUsages.js';

const file = 'packages/things/errors.ts';

const keys = (source: string) => extractUsages(source, file).map(usage => usage.key);

describe('error templates', () => {
  it('extracts the template of an ApplicationError as a used, already translated key', () => {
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
        key: 'Thing "{name}" not found',
        translated: true,
        fixable: false,
      }),
    ]);
  });

  it('extracts every template a class can pick from', () => {
    expect(
      keys(`import { ApplicationError } from '#errors';
        class Conflict extends ApplicationError {
          constructor({ template }) { super({ code: 'conflict', template }); }
          static first() { return new Conflict({ template: 'First text' }); }
          private static describe(a) {
            return a ? { template: 'Second text' } : { template: 'Third text' };
          }
        }`)
    ).toEqual(['First text', 'Second text', 'Third text']);
  });

  it('extracts the field templates of a ValidationError', () => {
    expect(
      keys(`import { ValidationError } from '#errors';
        class NameTaken extends ValidationError {
          constructor() { super([{ pointer: '', code: 'taken', template: 'The name is taken' }]); }
        }
        throw new ValidationError([{ pointer: '/a', code: 'b', template: 'must be a date' }]);`)
    ).toEqual(['The name is taken', 'must be a date']);
  });

  it('extracts the template of a class that reaches #errors through a parent in the same file', () => {
    expect(
      keys(`import { ApplicationError } from '#errors';
        abstract class ThingError extends ApplicationError {}
        class ThingBroken extends ThingError {
          constructor() { super({ code: 'thing.broken', template: 'The thing is broken' }); }
        }
        class Unrelated extends Error {
          constructor() { super({ template: 'Not ours' }); }
        }`)
    ).toEqual(['The thing is broken']);
  });

  it('skips a class tagged @untranslated, exported or not', () => {
    expect(
      keys(`import { ApplicationError } from '#errors';
        /** Job only. @untranslated */
        class Internal extends ApplicationError {
          constructor() { super({ code: 'a', template: 'Internal text' }); }
        }
        /** @untranslated */
        export class Exported extends ApplicationError {
          constructor() { super({ code: 'b', template: 'Exported text' }); }
        }`)
    ).toEqual([]);
  });

  it('ignores a `template` that is not the text of an #errors error', () => {
    expect(
      keys(`import { ValidationError } from 'ajv';
        const entity = { template: 'Some template' };
        throw new ValidationError([{ template: 'Not ours' }]);`)
    ).toEqual([]);
  });
});
