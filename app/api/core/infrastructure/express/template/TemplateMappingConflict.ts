import { ApplicationError } from '#errors';

/** The search index holds the property with another type: saving needs a full reindex. */
class TemplateMappingConflict extends ApplicationError {
  constructor(cause: unknown) {
    super({ code: 'template.mapping_conflict', template: 'mapping conflict', cause });
  }
}

export { TemplateMappingConflict };
