import { ApplicationError } from '#errors';
import type { Params } from '#errors';

/**
 * A suggestion could not be accepted because of the request itself — unknown ids, a mixed batch,
 * a suggestion still carrying an extraction error, or a value the target property rejects.
 *
 * The accept route answers 202 and reports over the websocket, so the text is all the user sees.
 */
class SuggestionAcceptanceError extends ApplicationError<Params> {
  constructor({
    code,
    template,
    params = {},
  }: {
    code: string;
    template: string;
    params?: Params;
  }) {
    super({ code, template, params });
  }

  static mixedExtractors() {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.mixed_extractors',
      template: 'All suggestions must come from the same extractor',
    });
  }

  static suggestionsNotFound() {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.not_found',
      template: 'Suggestion(s) not found.',
    });
  }

  static suggestionsWithError() {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.with_error',
      template: 'Some Suggestions have an error.',
    });
  }

  static partialAcceptanceNotAllowed() {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.partial_not_allowed',
      template: 'Partial acceptance is only allowed for multiselects or relationships.',
    });
  }

  static invalidThesaurusId(id: string, thesaurus: string) {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.invalid_thesaurus_id',
      template: 'Id is invalid: {id} ({thesaurus}).',
      params: { id, thesaurus },
    });
  }

  static invalidThesaurusIds(ids: string[], thesaurus: string) {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.invalid_thesaurus_ids',
      template: 'Ids are invalid: {ids} ({thesaurus}).',
      params: { ids: ids.join(', '), thesaurus },
    });
  }

  static addedValuesNotSuggested(values: string[]) {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.added_values_not_suggested',
      template:
        'Some of the accepted values do not exist in the suggestion: {values}. Cannot accept values that are not suggested.',
      params: { values: values.join(', ') },
    });
  }

  static removedValuesSuggested(values: string[]) {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.removed_values_suggested',
      template:
        'Some of the removed values exist in the suggestion: {values}. Cannot remove values that are suggested.',
      params: { values: values.join(', ') },
    });
  }

  static sharedIdsNotFound(sharedIds: string[]) {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.shared_ids_not_found',
      template: 'The following sharedIds do not exist in the database: {sharedIds}.',
      params: { sharedIds: sharedIds.join(', ') },
    });
  }

  static sharedIdsOfOtherTemplate(sharedIds: string[]) {
    return new SuggestionAcceptanceError({
      code: 'suggestion.not_accepted.shared_ids_of_other_template',
      template:
        'The following sharedIds do not match the content template in the relationship property: {sharedIds}.',
      params: { sharedIds: sharedIds.join(', ') },
    });
  }
}

export { SuggestionAcceptanceError };
