import { AbstractUseCase } from '../core/libs/UseCase.js';
import { EmailSender } from '../core/application/contracts/EmailSender.js';
import { SettingsDataSource } from '../core/application/contracts/SettingsDataSource.js';

type SendContactMessageInput = {
  name: string;
  email: string;
  message: string;
};

type Deps = {
  settingsDS: SettingsDataSource;
  emailSender: EmailSender;
};

class SendContactMessage extends AbstractUseCase<SendContactMessageInput, void, Deps> {
  async execute(input: SendContactMessageInput): Promise<void> {
    const { contactEmail } = await this.deps.settingsDS.readContactMail();

    if (!contactEmail) {
      throw new Error('Contact email is not configured');
    }

    await this.deps.emailSender.send({
      to: contactEmail,
      subject: `Contact mesage from ${input.name} ${input.email}`,
      text: input.message,
    });
  }
}

export { SendContactMessage };
export type { SendContactMessageInput };
