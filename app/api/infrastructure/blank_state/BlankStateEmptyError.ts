import { ApplicationError } from '#errors';

export class BlankStateEmptyError extends ApplicationError {
  constructor() {
    super({ code: 'blank_state.empty', template: 'No blank-state data to restore.' });
  }
}
