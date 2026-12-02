import { ApplicationError } from '#errors';

class PreserveNotConfigured extends ApplicationError {
  constructor() {
    super({ code: 'preserve.not_configured', template: 'Preserve configuration not found' });
  }
}

export { PreserveNotConfigured };
