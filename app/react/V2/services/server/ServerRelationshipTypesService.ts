import type { ServerApiClient } from '#api-client';
import { RelationTypesQueryServiceFactory } from '#api/relationships/query/factory/RelationTypesQueryServiceFactory.js';
import type { RelationshipType } from '#shared/contracts/RelationshipType.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { RelationshipTypesService } from '../contracts/RelationshipTypesService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

/**
 * `getAll` uses `createServerApiClient`. `countByTypes` is not on the client yet.
 */
const createServerRelationshipTypesService = (api: ServerApiClient): RelationshipTypesService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<RelationshipType[]>> => {
    try {
      const { rows } = await api.relationshipTypes.getAll();
      return [rows, undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  countByTypes: async (
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<{ [id: string]: number }>> => {
    try {
      return [await RelationTypesQueryServiceFactory.default().countByTypes()];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  upsert: async () => notImplemented<RelationshipType>(),

  delete: async () => notImplemented<void>(),
});

export { createServerRelationshipTypesService };
