/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class RelationshipTypeError extends Error {}

class MissingRelationshipTypeError extends RelationshipTypeError {}

class RelationshipTypeInUseByTemplates extends ApplicationError<{ templates: string }> {
  constructor(templateNames: string[]) {
    super({
      code: 'relationship_type.in_use_by_templates',
      template: 'Cannot delete type being used in templates: {templates}',
      params: { templates: templateNames.join(', ') },
    });
  }
}

class RelationshipTypeInUse extends ApplicationError {
  private constructor({ template }: { template: string }) {
    super({ code: 'relationship_type.in_use', template });
  }

  static byRelationships() {
    return new RelationshipTypeInUse({
      template: 'Cannot delete type being used in relationships',
    });
  }

  static byRelationshipQueries() {
    return new RelationshipTypeInUse({
      template: 'Cannot delete type being used in relationship queries',
    });
  }
}

export {
  RelationshipTypeError,
  MissingRelationshipTypeError,
  RelationshipTypeInUseByTemplates,
  RelationshipTypeInUse,
};
