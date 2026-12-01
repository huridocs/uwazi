import { ExternalServiceError } from '#errors';

describe('ExternalServiceError', () => {
  it('should name the service and keep the cause', () => {
    const cause = new Error('ECONNREFUSED');
    const error = new ExternalServiceError('segmentation', { cause });

    expect(error.service).toBe('segmentation');
    expect(error.cause).toBe(cause);
    expect(error.message).toBe('External service "segmentation" is unavailable');
    expect(error.name).toBe('ExternalServiceError');
    expect(error.retryAfterMs).toBeUndefined();
  });

  it('should carry how long to wait before retrying when the service told us', () => {
    const error = new ExternalServiceError('s3', {
      cause: new Error('SlowDown'),
      retryAfterMs: 2000,
    });

    expect(error.retryAfterMs).toBe(2000);
  });
});
