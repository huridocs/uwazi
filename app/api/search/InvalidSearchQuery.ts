import { ApplicationError } from '#errors';

/** Elasticsearch understood the request and refused the query: what the user asked is at fault. */
class InvalidSearchQuery extends ApplicationError {
  constructor(cause: unknown) {
    super({ code: 'search.invalid_query', template: 'Invalid search query', cause });
  }
}

export { InvalidSearchQuery };
