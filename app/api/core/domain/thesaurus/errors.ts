/* eslint-disable max-classes-per-file */
import { ApplicationError, ValidationError } from '#errors';

export class ThesaurusNotFoundError extends ApplicationError<{ thesaurusId: string }> {
  constructor(thesaurusId: string) {
    super({
      code: 'thesaurus.thesaurus_not_found_error',
      template: 'The Thesaurus with Id "{thesaurusId}" was not found',
      params: { thesaurusId },
    });
  }
}

export class ThesaurusNameAlreadyExistsError extends ValidationError {
  constructor(name: string) {
    const code = 'thesaurus.thesaurus_with_name_duplicated_error';
    super(
      [
        {
          pointer: '',
          type: code,
          template: 'A thesaurus with name "{name}" already exists',
          params: { name },
        },
      ],
      { code }
    );
  }
}

export class ThesaurusInUseError extends ApplicationError<{ templateCount: number }> {
  constructor(templateCount: number) {
    super({
      code: 'thesaurus.in_use',
      template:
        'Cannot delete thesaurus with {templateCount} associated templates. Please remove the related templates first.',
      params: { templateCount },
    });
  }
}
