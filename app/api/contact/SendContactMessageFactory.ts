import { EmailSender } from '../core/application/contracts/EmailSender.js';
import { SettingsDataSource } from '../core/application/contracts/SettingsDataSource.js';
import { EmailSenderFactory } from '../core/infrastructure/factories/EmailSenderFactory.js';
import { SettingsDataSourceFactory } from '../core/infrastructure/factories/SettingsDataSourceFactory.js';
import { SendContactMessage } from './SendContactMessage.js';

type Overrides = {
  emailSender?: EmailSender;
  settingsDS?: SettingsDataSource;
};

class SendContactMessageFactory {
  static default(overrides?: Overrides): SendContactMessage {
    return new SendContactMessage({
      settingsDS: overrides?.settingsDS ?? SettingsDataSourceFactory.default(),
      emailSender: overrides?.emailSender ?? EmailSenderFactory.default(),
    });
  }
}

export { SendContactMessageFactory };
