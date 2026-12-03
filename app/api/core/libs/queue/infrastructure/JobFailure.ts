import { ApplicationError, ValidationError } from '#errors';
import type { JobInfo } from '../application/contracts/Dispatchable.js';
import { NonRetryableJobError } from './errors.js';

/** What a job's failure means for the queue. The worker and the jobs that clean up must agree. */
class JobFailure {
  /** Trying again cannot change it: an expected error, or one the job says is permanent. */
  static isPermanent(error: unknown): boolean {
    return (
      error instanceof NonRetryableJobError ||
      error instanceof ApplicationError ||
      error instanceof ValidationError
    );
  }

  /** No attempt follows this one, so whatever the job left half done is cleaned up now. */
  static isFinal(error: unknown, jobInfo?: JobInfo): boolean {
    const isLastAttempt = jobInfo !== undefined && jobInfo.retryCount >= jobInfo.maxRetries;
    return isLastAttempt || JobFailure.isPermanent(error);
  }
}

export { JobFailure };
