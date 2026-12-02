/* eslint-disable max-classes-per-file */
import { ValidationError } from '#errors';
import { DomainError } from '#api/core/domain/error/DomainError.js';

export class ThesaurusValueNotFoundError extends DomainError {
  constructor(value: string, thesaurusName: string) {
    super(
      `The value "${value}" does not exist in the referenced Thesaurus "${thesaurusName}"`,
      'application.property_assignment_creator.thesaurus_value_not_found_error'
    );
  }
}

export class IncorrectPropertyTypeError extends DomainError {
  constructor(actualType: string, serviceName: string) {
    super(
      `The following type is incorrect for ${serviceName}. Type = ${actualType}`,
      'application.property_creator.incorrect_property_type_error'
    );
  }
}

export class InsufficientPermissionsToPublishError extends DomainError {
  constructor() {
    super(
      'Insufficient permissions to change the published status of this entity',
      'entity_access_policy.insufficient_permissions_to_publish'
    );
  }
}

export class UnknownTranslationLanguageError extends ValidationError {
  constructor(readonly language: string) {
    super(
      [
        {
          pointer: '',
          code: 'unknownTranslationLanguage',
          template: 'Translation language "{language}" is not installed.',
          params: { language },
        },
      ],
      { code: 'entity.translations.unknown_language_error' }
    );
  }
}

export class UnknownTargetLanguageError extends ValidationError {
  constructor(readonly language: string) {
    super(
      [
        {
          pointer: '',
          code: 'unknownTargetLanguage',
          template: 'Language "{language}" is not installed.',
          params: { language },
        },
      ],
      { code: 'entity.language.unknown_language_error' }
    );
  }
}

export class TargetLanguageInTranslationsError extends ValidationError {
  constructor(readonly language: string) {
    super(
      [
        {
          pointer: '',
          code: 'targetLanguageInTranslations',
          template:
            'Translations cannot include "{language}": it is the target language of the request.',
          params: { language },
        },
      ],
      { code: 'entity.translations.target_language_error' }
    );
  }
}

export class MissingTranslationLanguageError extends ValidationError {
  constructor(readonly language: string) {
    super(
      [
        {
          pointer: '',
          code: 'missingTranslationLanguage',
          template: 'Translations are missing the installed language "{language}".',
          params: { language },
        },
      ],
      { code: 'entity.translations.missing_language_error' }
    );
  }
}
