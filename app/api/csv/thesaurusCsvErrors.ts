/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class NestedValueWithoutParent extends ApplicationError {
  constructor() {
    super({
      code: 'thesaurus.csv_nested_value_without_parent',
      template: 'Invalid csv: nested value need to be under a non-nested value',
    });
  }
}

class MixedNestingInRow extends ApplicationError {
  constructor() {
    super({
      code: 'thesaurus.csv_mixed_nesting_in_row',
      template: 'Invalid csv: all the values for a row must be either nested or non-nested',
    });
  }
}

export { NestedValueWithoutParent, MixedNestingInRow };
