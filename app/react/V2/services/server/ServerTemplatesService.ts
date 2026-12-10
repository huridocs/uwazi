import type { ServerApiClient } from '#api-client';
import { ServerApiError } from '#api-client';
import type { Template } from '#shared/contracts/Template.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { TemplatesService } from '../contracts/TemplatesService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

const createServerTemplatesService = (api: ServerApiClient): TemplatesService => ({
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
      const template = await api.templates.getById(id);
      return [template as Template, undefined];
    } catch (e) {
      if (e instanceof ServerApiError && e.status === 404) {
        return [undefined, undefined];
      }
      return [undefined, toServiceError(e)];
    }
  },

  checkEntityCounts: async (
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<Record<string, number>>> => {
    try {
      return [await api.entities.countByTemplates()];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  checkEntityCount: async (
    templateId: string,
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<number>> => {
    try {
      return [await api.entities.countByTemplate({ templateId })];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  upsert: async () => notImplemented<Template>(),

  delete: async () => notImplemented<void>(),

  setDefault: async () => notImplemented<Template>(),
});

export { createServerTemplatesService };
