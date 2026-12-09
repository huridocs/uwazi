import { GetThesauriController } from '#api/core/infrastructure/express/thesaurus/GetThesauriController.js';

import type { ThesauriQuery, ThesauriResponse } from '../../application/contracts/Thesauri.js';
import type { ControllerInvoker } from '../ControllerInvoker.js';

class ThesauriClient {
  constructor(private readonly invoker: ControllerInvoker) {}

  async getAll(query: ThesauriQuery = {}) {
    return this.invoker.invoke<ThesauriResponse>(GetThesauriController, query);
  }
}

export { ThesauriClient };
