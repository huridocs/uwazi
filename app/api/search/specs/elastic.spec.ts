import { errors as elasticErrors } from '@elastic/elasticsearch';
import { ExternalServiceError } from '#errors';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { elastic, elasticClient } from '../elastic.js';

const responseError = (statusCode: number) =>
  new elasticErrors.ResponseError({ statusCode, body: {} } as any);

describe('elastic', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  const searchFailingWith = async (error: Error) => {
    jest.spyOn(elasticClient, 'search').mockImplementation((async () => {
      throw error;
    }) as any);
    return elastic.search({}).catch(e => e);
  };

  it('should report a full thread pool as Elasticsearch being unavailable', async () => {
    const rejection = responseError(429);
    const error = await searchFailingWith(rejection);

    expect(error).toBeInstanceOf(ExternalServiceError);
    expect(error.service).toBe('elasticsearch');
    expect(error.cause).toBe(rejection);
  });

  it('should do so for the operations on indices too', async () => {
    jest.spyOn(elasticClient.indices, 'refresh').mockImplementation((async () => {
      throw responseError(429);
    }) as any);

    await expect(elastic.indices.refresh()).rejects.toBeInstanceOf(ExternalServiceError);
  });

  it.each([
    ['a bad query', responseError(400)],
    [
      'an unreachable cluster',
      new elasticErrors.ConnectionError('connect ECONNREFUSED', {} as any),
    ],
  ])('should leave %s as it is', async (_case, failure) => {
    expect(await searchFailingWith(failure)).toBe(failure);
  });
});
