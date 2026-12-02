import { ApplicationError } from '#errors';

export class InvalidTranslationResponseError extends ApplicationError {
  constructor() {
    super({
      code: 'translationService.invalid_response',
      template: 'Translation service did not return translated_text',
    });
  }
}

export class TranslationServiceRequestError extends ApplicationError {
  constructor(cause?: Error) {
    super({
      code: 'translationService.request_failed',
      template: 'Translation service request failed',
      cause,
    });
  }
}
