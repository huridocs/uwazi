import { GetLanguagesController } from '#api/core/infrastructure/express/language/GetLanguagesController.js';

import type { LanguagesResponse } from '../../application/contracts/Languages.js';
import type { ControllerInvoker } from '../ControllerInvoker.js';

class LanguagesClient {
  constructor(private readonly invoker: ControllerInvoker) {}

  async getAll() {
    return this.invoker.invoke<LanguagesResponse>(GetLanguagesController);
  }
}

export { LanguagesClient };
