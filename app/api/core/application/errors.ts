/* eslint-disable max-classes-per-file */
import { ApplicationError, ValidationError } from '#errors';

export class ThesaurusValueNotFoundError extends ApplicationError<{
  value: string;
  thesaurusName: string;
}> {
  constructor(value: string, thesaurusName: string) {
    super({
      code: 'application.property_assignment_creator.thesaurus_value_not_found_error',
      template: 'The value "{value}" does not exist in the referenced Thesaurus "{thesaurusName}"',
      params: { value, thesaurusName },
    });
  }
}

export class IncorrectPropertyTypeError extends ApplicationError<{
  serviceName: string;
  actualType: string;
}> {
  constructor(actualType: string, serviceName: string) {
    super({
      code: 'application.property_creator.incorrect_property_type_error',
      template: 'The following type is incorrect for {serviceName}. Type = {actualType}',
      params: { serviceName, actualType },
    });
  }
}

export class InsufficientPermissionsToPublishError extends ApplicationError {
  constructor() {
    super({
      code: 'entity_access_policy.insufficient_permissions_to_publish',
      template: 'Insufficient permissions to change the published status of this entity',
    });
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
