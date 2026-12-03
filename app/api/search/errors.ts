/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

/** Elasticsearch understood the request and refused the query: what the user asked is at fault. */
class InvalidSearchQuery extends ApplicationError {
  constructor(cause: unknown) {
    super({ code: 'search.invalid_query', template: 'Invalid search query', cause });
  }
}

class MalformedSearchQuery extends ApplicationError {
  constructor(cause: unknown) {
    super({ code: 'search.malformed_query', template: 'Invalid Query', cause });
  }
}

class SearchPropertyNotFound extends ApplicationError<{ property: string }> {
  constructor(property: string) {
    super({
      code: 'search.property_not_found',
      template: 'Property {property} not found',
      params: { property },
    });
  }
}

export { InvalidSearchQuery, MalformedSearchQuery, SearchPropertyNotFound };
