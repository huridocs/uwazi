import nodemailer, { Transporter } from 'nodemailer';
import { config } from '#api/config.js';
import { EmailSender, EmailMessage } from '#api/core/application/contracts/EmailSender.js';
import { SettingsDataSource } from '#api/core/application/contracts/SettingsDataSource.js';

const DEFAULT_TRANSPORTER_OPTIONS = {
  sendmail: true,
  newline: 'unix',
  path: '/usr/sbin/sendmail',
  secure: false,
  tls: {
    rejectUnauthorized: false,
  },
};

type TransporterConfig = string | typeof DEFAULT_TRANSPORTER_OPTIONS;

function resolveMailerConfig(
  tenantConfig: string | undefined,
  envConfig: string | undefined
): TransporterConfig {
  if (tenantConfig) {
    return tenantConfig;
  }
  if (envConfig) {
    return envConfig;
  }
  return DEFAULT_TRANSPORTER_OPTIONS;
}

class NodemailerEmailSender implements EmailSender {
  private static transporter: Transporter | null = null;

  private static configFingerprint: string | null = null;

  constructor(
    private settingsDS: SettingsDataSource,
    private envMailerConfig: string | undefined = config.mail.mailerConfig
  ) {}

  static createTransporter(cfg: TransporterConfig = DEFAULT_TRANSPORTER_OPTIONS) {
    const configFingerprint = JSON.stringify(cfg);

    if (
      !NodemailerEmailSender.transporter ||
      configFingerprint !== NodemailerEmailSender.configFingerprint
    ) {
      NodemailerEmailSender.transporter = nodemailer.createTransport(cfg);
      NodemailerEmailSender.configFingerprint = configFingerprint;
    }

    return NodemailerEmailSender.transporter;
  }

  async send(message: EmailMessage): Promise<void> {
    const settings = await this.settingsDS.get();

    const transporter = NodemailerEmailSender.createTransporter(
      resolveMailerConfig(settings.mailerConfig, this.envMailerConfig)
    );

    const senderEmail = settings.senderEmail || config.mail.defaultSenderEmail;
    const siteName = settings.site_name || config.mail.defaultSiteName;
    const from = `"${siteName}" <${senderEmail}>`;

    await new Promise<void>((resolve, reject) => {
      transporter.sendMail({ ...message, from }, (error: Error | null) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }
}

export { NodemailerEmailSender, resolveMailerConfig };
