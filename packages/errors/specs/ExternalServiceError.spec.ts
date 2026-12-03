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

  it('should have a generic code and no text for the user by default', () => {
    const error = new ExternalServiceError('s3', { cause: new Error('SlowDown') });

    expect(error.code).toBe('service_unavailable');
    expect(error.template).toBeUndefined();
  });

  it('should let a subclass give its own code and text', () => {
    class OcrDown extends ExternalServiceError {
      constructor(cause: Error) {
        super('ocr', { cause, code: 'ocr.down', template: 'OCR is down' });
      }
    }
    const error = new OcrDown(new Error('ECONNREFUSED'));

    expect(error).toMatchObject({
      name: 'OcrDown',
      service: 'ocr',
      code: 'ocr.down',
      template: 'OCR is down',
      message: 'OCR is down',
    });
  });
});
