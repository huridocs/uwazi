import { ApplicationError } from '#errors';

class MalformedRequestBody extends ApplicationError {
  constructor(cause?: unknown) {
    super({
      code: 'request.malformed_body',
      template: 'The request body is not valid JSON',
      cause,
    });
  }

  /** What body-parser throws when the body does not parse. */
  static isCausedBy(error: unknown): boolean {
    return error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed';
  }
}

export { MalformedRequestBody };
