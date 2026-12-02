/* eslint-disable max-classes-per-file */
import { z } from 'zod';
import { ApplicationError, ExternalServiceError, ValidationError } from '#errors';
import { ErrorPayloadSchema } from '../../contracts/ErrorPayload.js';
import { ConfigMissing } from '../../runtime/ConfigMissing.js';
import { ErrorMapper } from '../ErrorMapper.js';
import type { ErrorCategoryMappings } from '../ErrorMapper.js';
import { UsageError } from '../UsageError.js';
import { ExitCode } from '../ExitCode.js';

class RuleBroken extends ApplicationError {
  constructor() {
    super({ code: 'user.last_user', template: 'Cannot delete last remaining user' });
  }
}

class Missing extends ApplicationError {
  constructor() {
    super({ code: 'user.not_found', template: 'User bob not found' });
  }
}

class Duplicated extends ApplicationError {
  constructor() {
    super({ code: 'user.duplicated_user', template: 'The username "bob" already exists' });
  }
}

class InvalidLanguage extends ValidationError {
  constructor() {
    super(
      [
        {
          pointer: '/language',
          code: 'unknownLanguage',
          template: 'Language "{language}" is not installed.',
          params: { language: 'xx' },
        },
      ],
      { code: 'entity.language.unknown_language_error' }
    );
  }
}

class ThingMissing extends ApplicationError<{ name: string }> {
  constructor(name: string) {
    super({ code: 'thing.missing', template: 'Thing {name} not found', params: { name } });
  }
}

class SpecialThingMissing extends ThingMissing {}

const invalidThing = new ValidationError(
  [
    { pointer: '/language', code: 'unknownLanguage', template: 'is not installed' },
    { pointer: '/values/0', code: 'required', template: 'is required' },
  ],
  { code: 'thing.invalid' }
);

const cause = new Error('ECONNREFUSED');

const serviceDown = new ExternalServiceError('thing', {
  cause,
  code: 'thing.service_unavailable',
  template: 'The thing service is unavailable',
});

const storageDown = new ExternalServiceError('s3', { cause });

const errors: ErrorCategoryMappings = [
  [Missing, 'not_found'],
  [Duplicated, 'conflict'],
  [SpecialThingMissing, 'conflict'],
  [ThingMissing, 'not_found'],
];

const zodError = () => {
  const result = z
    .object({ email: z.string().email(), assignedGroupIds: z.array(z.string()) })
    .safeParse({ email: 'nope', assignedGroupIds: 'x' });
  if (result.success) throw new Error('expected a zod error');
  return result.error;
};

const fieldMap = { email: '--email', assignedGroupIds: '--groups', language: '--language' };

describe('ErrorMapper', () => {
  describe('toExitCode()', () => {
    it.each([
      [zodError(), ExitCode.Validation],
      [new InvalidLanguage(), ExitCode.Validation],
      [new Missing(), ExitCode.NotFound],
      [new Duplicated(), ExitCode.Conflict],
      [new RuleBroken(), ExitCode.RuleViolation],
      [new ThingMissing('a'), ExitCode.NotFound],
      [new SpecialThingMissing('a'), ExitCode.Conflict],
      [invalidThing, ExitCode.Validation],
      [serviceDown, ExitCode.RuleViolation],
      [storageDown, ExitCode.Unexpected],
      [new UsageError('Unknown argument: foo'), ExitCode.Validation],
      [new ConfigMissing(['MONGO_URI']), ExitCode.Unexpected],
      [new Error('boom'), ExitCode.Unexpected],
      ['not even an error', ExitCode.Unexpected],
    ])('should map %s to %s', (error, exitCode) => {
      expect(ErrorMapper.toExitCode(error, errors)).toBe(exitCode);
    });
  });

  describe('toPayload()', () => {
    it('should list every zod issue under its CLI flag name', () => {
      expect(ErrorMapper.toPayload(zodError(), { fieldMap, errors })).toEqual({
        error: {
          code: 'validation.failed',
          category: 'validation',
          message: 'Invalid arguments',
          validation: [
            { field: '--email', code: 'invalid_string', message: 'Invalid email' },
            {
              field: '--groups',
              code: 'invalid_type',
              message: 'Expected array, received string',
            },
          ],
        },
      });
    });

    it('should keep the internal path when a field has no flag mapping', () => {
      const payload = ErrorMapper.toPayload(zodError(), { fieldMap: {}, errors });

      expect(payload.error.validation?.map(v => v.field)).toEqual(['email', 'assignedGroupIds']);
    });

    it('should map the validation error of a named rule', () => {
      expect(ErrorMapper.toPayload(new InvalidLanguage(), { fieldMap, errors }).error).toEqual({
        code: 'entity.language.unknown_language_error',
        category: 'validation',
        message: 'Language "xx" is not installed.',
        validation: [
          {
            field: '--language',
            code: 'unknownLanguage',
            message: 'Language "xx" is not installed.',
          },
        ],
      });
    });

    it.each([
      [new Missing(), 'user.not_found', 'not_found'],
      [new Duplicated(), 'user.duplicated_user', 'conflict'],
      [new RuleBroken(), 'user.last_user', 'rule_violation'],
      [serviceDown, 'thing.service_unavailable', 'rule_violation'],
      [storageDown, 'unexpected', 'unexpected'],
    ])('should keep code, category and message of %s', (error, code, category) => {
      expect(ErrorMapper.toPayload(error, { fieldMap, errors }).error).toEqual({
        code,
        category,
        message: error.message,
      });
    });

    it('should take the category of an application error from the mappings', () => {
      expect(ErrorMapper.toPayload(new ThingMissing('a'), { fieldMap, errors }).error).toEqual({
        code: 'thing.missing',
        category: 'not_found',
        message: 'Thing a not found',
      });
    });

    it('should list every field of a contract validation error under what the user sent', () => {
      expect(ErrorMapper.toPayload(invalidThing, { fieldMap, errors }).error).toEqual({
        code: 'thing.invalid',
        category: 'validation',
        message: invalidThing.message,
        validation: [
          { field: '--language', code: 'unknownLanguage', message: 'is not installed' },
          { field: 'values.0', code: 'required', message: 'is required' },
        ],
      });
    });

    it('should report a usage error as a validation failure', () => {
      expect(
        ErrorMapper.toPayload(new UsageError('Unknown argument: foo'), { fieldMap: {}, errors })
          .error
      ).toEqual({
        code: 'usage.invalid',
        category: 'validation',
        message: 'Unknown argument: foo',
      });
    });

    it('should expose the missing variables of ConfigMissing as details', () => {
      expect(
        ErrorMapper.toPayload(new ConfigMissing(['MONGO_URI', 'POSTGRES_DB']), {
          fieldMap: {},
          errors,
        })
      ).toEqual({
        error: {
          code: 'config.missing',
          category: 'unexpected',
          message: 'Missing required configuration: MONGO_URI, POSTGRES_DB',
          details: { missing: ['MONGO_URI', 'POSTGRES_DB'] },
        },
      });
    });

    it('should report anything else as unexpected', () => {
      expect(ErrorMapper.toPayload(new Error('boom'), { fieldMap: {}, errors }).error).toEqual({
        code: 'unexpected',
        category: 'unexpected',
        message: 'boom',
      });
      expect(ErrorMapper.toPayload('a string', { fieldMap: {}, errors }).error).toEqual({
        code: 'unexpected',
        category: 'unexpected',
        message: 'a string',
      });
    });

    it('should attach the correlationId when given', () => {
      expect(
        ErrorMapper.toPayload(new Missing(), { fieldMap: {}, errors, correlationId: 'corr-1' })
          .error.correlationId
      ).toBe('corr-1');
    });

    it.each([zodError(), new InvalidLanguage(), new Missing(), new ConfigMissing(['X']), 1])(
      'should always produce a payload that honours the contract (%s)',
      error => {
        expect(() =>
          ErrorPayloadSchema.parse(ErrorMapper.toPayload(error, { fieldMap, errors }))
        ).not.toThrow();
      }
    );
  });
});
