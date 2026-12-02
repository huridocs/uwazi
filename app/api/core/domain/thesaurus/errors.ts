/* eslint-disable max-classes-per-file */
import { ValidationError } from '#errors';
import { DomainError } from '../error/DomainError.js';

export class ThesaurusNotFoundError extends DomainError {
  constructor(thesaurusId: string) {
    super(
      `The Thesaurus with Id "${thesaurusId}" was not found`,
      'thesaurus.thesaurus_not_found_error'
    );
  }
}

export class ThesaurusNameAlreadyExistsError extends ValidationError {
  constructor(name: string) {
    const code = 'thesaurus.thesaurus_with_name_duplicated_error';
    super(
      [
        {
          pointer: '',
          code,
          template: 'A thesaurus with name "{name}" already exists',
          params: { name },
        },
      ],
      { code }
    );
  }
}

export class ThesaurusInUseError extends DomainError {
  constructor(templateCount: number) {
    super(
      `Cannot delete thesaurus with ${templateCount} associated templates. Please remove the related templates first.`,
      'thesaurus.in_use'
    );
  }
}
