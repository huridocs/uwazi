import { ApplicationError } from '#errors';
import type { Params } from '#errors';

export class InvalidTranslationResponseError extends ApplicationError {
  constructor() {
    super({
      code: 'translationService.invalid_response',
      template: 'Translation service did not return translated_text',
    });
  }
}

export class TranslationServiceRequestError extends ApplicationError<Params> {
  constructor(cause?: Error) {
    const code = 'translationService.request_failed';
    super(
      cause?.message
        ? {
            code,
            template: 'Translation service request failed: {reason}',
            params: { reason: cause.message },
            cause,
          }
        : { code, template: 'Translation service request failed', params: {}, cause }
    );
  }
}
