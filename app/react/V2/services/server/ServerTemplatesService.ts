import type { ServerApiClient } from '#api-client';
import { EntitiesQueryServiceFactory } from '#api/core/infrastructure/factories/EntitiesQueryServiceFactory.js';
import { TemplatesDAOFactory } from '#api/core/infrastructure/factories/TemplatesDAOFactory.js';
import { User } from '#api/users.v2/model/User.js';
import type { Template } from '#shared/contracts/Template.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { TemplatesService } from '../contracts/TemplatesService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';
import type { ServerServiceContext } from './types.js';

/** Mongo ObjectIds → strings, matching HTTP JSON serialization. */
const serializeTemplate = (
  template: { _id: { toString(): string } } & Record<string, unknown>
): Template => {
  const { _id, ...rest } = template;
  return {
    ...(rest as Omit<Template, '_id'>),
    _id: _id.toString(),
  };
};

const serializeTemplates = (
  rows: Array<{ _id: { toString(): string } } & Record<string, unknown>>
): Template[] => rows.map(serializeTemplate);

/**
 * Templates reads available on `createServerApiClient` use the client.
 * `getById` / entity-count helpers are not on the client yet — keep the factories.
 */
const createServerTemplatesService = (
  api: ServerApiClient,
  ctx: ServerServiceContext
): TemplatesService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<Template[]>> => {
    try {
      const { rows } = await api.templates.getAll();
      return [rows as Template[], undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  getById: async (
    id: string,
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<Template | undefined>> => {
    try {
      const rows = await TemplatesDAOFactory.default().get([id]);
      const [serialized] = serializeTemplates(
        rows as Array<{ _id: { toString(): string } } & Record<string, unknown>>
      );
      return [serialized, undefined];
    } catch (e) {
      return [undefined, toServiceError(e)];
    }
  },

  checkEntityCounts: async (
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<Record<string, number>>> => {
    try {
      return [
        await EntitiesQueryServiceFactory.default(
          User.createFrom(ctx.user ?? null)
        ).countByTemplates(),
      ];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  checkEntityCount: async (
    templateId: string,
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<number>> => {
    try {
      return [
        await EntitiesQueryServiceFactory.default(
          User.createFrom(ctx.user ?? null)
        ).countByTemplate({ templateId }),
      ];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  upsert: async () => notImplemented<Template>(),

  delete: async () => notImplemented<void>(),

  setDefault: async () => notImplemented<Template>(),
});

export { createServerTemplatesService };
