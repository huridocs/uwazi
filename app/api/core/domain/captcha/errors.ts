/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class CaptchaInvalid extends ApplicationError {
  constructor() {
    super({ code: 'captcha.invalid', template: 'Invalid captcha' });
  }
}

class CaptchaNotFound extends ApplicationError<{ id: string }> {
  constructor(id: string) {
    super({ code: 'captcha.not_found', template: 'Captcha "{id}" not found', params: { id } });
  }
}

export { CaptchaInvalid, CaptchaNotFound };
