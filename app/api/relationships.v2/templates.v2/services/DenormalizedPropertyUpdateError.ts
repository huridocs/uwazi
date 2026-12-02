import { ApplicationError } from '#errors';

class DenormalizedPropertyUpdateError extends ApplicationError<{ properties: string }> {
  constructor(propertyNames: string[]) {
    super({
      code: 'template.denormalized_property_update',
      template:
        'Cannot update denormalized property of a relationship property. The following properties try to do so: {properties}',
      params: { properties: propertyNames.join(', ') },
    });
  }
}

export { DenormalizedPropertyUpdateError };
