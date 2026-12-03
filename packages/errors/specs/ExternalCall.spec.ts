import { ExternalCall, ExternalServiceError } from '#errors';

const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });

const failWith = (error: unknown) => async () => {
  throw error;
};

describe('ExternalCall', () => {
  it('should return what the call returns', async () => {
    expect(await ExternalCall.to('thing', async () => 'answer')).toBe('answer');
  });

  it('should report a transient failure as the service being unavailable', async () => {
    const cause = Object.assign(new Error('busy'), {
      status: 429,
      response: { headers: { 'retry-after': '3' } },
    });
    const error = await ExternalCall.to('thing', failWith(cause)).catch(e => e);

    expect(error).toBeInstanceOf(ExternalServiceError);
    expect(error).toMatchObject({ service: 'thing', retryAfterMs: 3000 });
    expect(error.cause).toBe(cause);
  });

  it('should leave any other failure as it is', async () => {
    const badRequest = Object.assign(new Error('bad request'), { status: 400 });

    await expect(ExternalCall.to('thing', failWith(badRequest))).rejects.toBe(badRequest);
  });

  it('should keep the service a nested call already blamed', async () => {
    const inner = new ExternalServiceError('other', { cause: refused });

    await expect(ExternalCall.to('thing', failWith(inner))).rejects.toBe(inner);
  });
});
