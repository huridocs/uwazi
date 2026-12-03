/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class PublicEntityIdNotAllowed extends ApplicationError {
  constructor() {
    super({ code: 'public_entity.id_not_allowed', template: 'Unauthorized _id property' });
  }
}

class PublicTemplateNotAllowed extends ApplicationError {
  constructor() {
    super({ code: 'public_entity.template_not_allowed', template: 'Unauthorized public template' });
  }
}

class PublicFormDestinationNotConfigured extends ApplicationError {
  constructor() {
    super({
      code: 'public_form.destination_not_configured',
      template: 'Remote public form destination not configured',
    });
  }
}

export { PublicEntityIdNotAllowed, PublicTemplateNotAllowed, PublicFormDestinationNotConfigured };
