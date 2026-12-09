/* eslint-disable max-classes-per-file */
import { ApplicationError } from '#errors';

class SessionNotFound extends ApplicationError {
  constructor() {
    super({ code: 'ai_assistant.session_not_found', template: 'Session not found' });
  }
}

class UsernameNotFound extends ApplicationError {
  constructor() {
    super({ code: 'ai_assistant.username_not_found', template: 'User username not found' });
  }
}

export { SessionNotFound, UsernameNotFound };
