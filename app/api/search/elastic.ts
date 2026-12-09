import elasticSearch, { errors, RequestParams } from '@elastic/elasticsearch';
import { IndicesPutSettings } from '@elastic/elasticsearch/api/requestParams';
import {
  RequestBody,
  RequestNDBody,
  TransportRequestOptions,
} from '@elastic/elasticsearch/lib/Transport';
import { ExternalServiceError, TransientFailure } from '#errors';
import { config } from '#api/config.js';
import { tenants } from '#api/tenants/index.js';
import { EntitySchema } from '#shared/types/entityType.js';
import { IndicesCreate, IndicesDelete, IndicesPutMapping, SearchResponse } from './elasticTypes.js';

const elasticClient = new elasticSearch.Client({
  nodes: config.elasticsearch.nodes,
  requestTimeout: config.elasticsearch.requestTimeout,
  auth: config.elasticsearch.auth,
});

/**
 * A full thread pool rejects requests under load, which passes. An unreachable cluster stays a
 * native error: that one has to alert us.
 */
const catchOverload = async <T>(call: () => Promise<T>): Promise<T> => {
  try {
    return await call();
  } catch (error) {
    if (error instanceof errors.ResponseError && error.statusCode === 429) {
      throw new ExternalServiceError('elasticsearch', {
        cause: error,
        retryAfterMs: TransientFailure.retryAfterMs(error),
      });
    }
    throw error;
  }
};

const elastic = {
  async search(params?: RequestParams.Search<RequestBody>, options?: TransportRequestOptions) {
    return catchOverload(async () =>
      elasticClient.search<SearchResponse<EntitySchema>, RequestBody>(
        { ...params, index: tenants.current().indexName },
        options
      )
    );
  },

  async delete(params: RequestParams.Delete, options?: TransportRequestOptions) {
    return catchOverload(async () =>
      elasticClient.delete({ ...params, index: tenants.current().indexName }, options)
    );
  },

  async bulk(params: RequestParams.Bulk<RequestNDBody>, options?: TransportRequestOptions) {
    return catchOverload(async () =>
      elasticClient.bulk({ ...params, index: tenants.current().indexName }, options)
    );
  },

  async deleteByQuery(
    params: RequestParams.DeleteByQuery<RequestBody>,
    options?: TransportRequestOptions
  ) {
    return catchOverload(async () =>
      elasticClient.deleteByQuery({ ...params, index: tenants.current().indexName }, options)
    );
  },

  indices: {
    async putSettings(params: IndicesPutSettings, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.indices.putSettings(
          {
            ...params,
            index: tenants.current().indexName,
          },
          options
        )
      );
    },

    async putMapping(params: IndicesPutMapping, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.indices.putMapping({ ...params, index: tenants.current().indexName }, options)
      );
    },

    async getMapping(params?: RequestParams.IndicesGetMapping, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.indices.getMapping({ ...params, index: tenants.current().indexName }, options)
      );
    },

    async delete(params?: IndicesDelete, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.indices.delete({ ...params, index: tenants.current().indexName }, options)
      );
    },

    async create(params?: IndicesCreate, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.indices.create({ ...params, index: tenants.current().indexName }, options)
      );
    },

    async refresh(params?: RequestParams.IndicesRefresh, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.indices.refresh({ ...params, index: tenants.current().indexName }, options)
      );
    },

    async validateQuery(
      params?: RequestParams.IndicesValidateQuery<RequestBody>,
      options?: TransportRequestOptions
    ) {
      return catchOverload(async () =>
        elasticClient.indices.validateQuery(
          { ...params, index: tenants.current().indexName },
          options
        )
      );
    },

    async analyze(
      params?: RequestParams.IndicesAnalyze<RequestBody>,
      options?: TransportRequestOptions
    ) {
      return catchOverload(async () =>
        elasticClient.indices.analyze({ ...params, index: tenants.current().indexName }, options)
      );
    },
  },

  cat: {
    async indices(params?: RequestParams.CatIndices, options?: TransportRequestOptions) {
      return catchOverload(async () =>
        elasticClient.cat.indices({ ...params, index: tenants.current().indexName }, options)
      );
    },
  },
};

export { elastic, elasticClient };
