/* eslint-disable max-classes-per-file */
import { ApplicationError, ExternalServiceError, ValidationError } from '#errors';
import { NonRetryableJobError } from '../errors.js';
import { JobFailure } from '../JobFailure.js';

class ThingMissing extends ApplicationError {
  constructor() {
    super({ code: 'thing.missing', template: 'Thing not found' });
  }
}

const invalid = new ValidationError([{ pointer: '/a', code: 'required', template: 'is required' }]);
const outage = new ExternalServiceError('s3', { cause: new Error('SlowDown') });

describe('JobFailure', () => {
  it.each([
    ['an ApplicationError', new ThingMissing(), true],
    ['a ValidationError', invalid, true],
    ['a NonRetryableJobError', new NonRetryableJobError(new Error('no')), true],
    ['an ExternalServiceError', outage, false],
    ['a native error', new Error('boom'), false],
    ['something that is not an error', 'boom', false],
  ])('should say whether %s is permanent', (_case, error, expected) => {
    expect(JobFailure.isPermanent(error)).toBe(expected);
  });

  it.each([
    ['a failure with attempts left', new Error('boom'), 1, false],
    ['the failure of the last attempt', new Error('boom'), 3, true],
    ['a permanent failure with attempts left', new ThingMissing(), 1, true],
  ])('should say whether %s is the end of the job', (_case, error, retryCount, expected) => {
    expect(JobFailure.isFinal(error, { namespace: 'tenant', retryCount, maxRetries: 3 })).toBe(
      expected
    );
  });

  it('should only end on a permanent failure when nothing is known about the attempts', () => {
    expect(JobFailure.isFinal(new Error('boom'))).toBe(false);
    expect(JobFailure.isFinal(new ThingMissing())).toBe(true);
  });
});
