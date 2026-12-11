import type { ServerApiClient } from '#api-client';
import type { Thesaurus } from '#shared/contracts/Thesaurus.js';
import type { ApiResponse } from '#V2/api/ApiResponse.js';
import type { ThesaurusService } from '../contracts/ThesaurusService.js';
import type { ServiceRequestOptions } from '../contracts/ServiceRequestOptions.js';
import { notImplemented } from './notImplemented.js';
import { toServiceError } from './toServiceError.js';

const createServerThesaurusService = (api: ServerApiClient): ThesaurusService => ({
  getAll: async (_options?: ServiceRequestOptions): Promise<ApiResponse<Thesaurus[]>> => {
    try {
      const { rows } = await api.thesauri.getAll();
      return [rows, undefined];
    } catch (e) {
      return [undefined as never, toServiceError(e)];
    }
  },

  getById: async (
    id: string,
    _options?: ServiceRequestOptions
  ): Promise<ApiResponse<Thesaurus | undefined>> => {
    try {
      const { rows } = await api.thesauri.getAll({ _id: id });
      return [rows[0], undefined];
    } catch (e) {
      return [undefined, toServiceError(e)];
    }
  },

  upsert: async () => notImplemented<Thesaurus>(),

  delete: async () => notImplemented<void>(),

  importFromFile: async () => notImplemented<Thesaurus>(),
});

export { createServerThesaurusService };
