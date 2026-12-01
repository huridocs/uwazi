import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { EmailMessage, EmailSender } from '#api/core/application/contracts/EmailSender.js';
import { SendContactMessageFactory } from '../SendContactMessageFactory.js';

describe('SendContactMessage', () => {
  let sent: EmailMessage[];
  let emailSender: EmailSender;

  beforeEach(() => {
    sent = [];
    emailSender = {
      send: async (message: EmailMessage) => {
        sent.push(message);
      },
    };
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  const sendMessage = async (input: { name: string; email: string; message: string }) =>
    testingEnvironment.runWithContext(async () =>
      SendContactMessageFactory.default({ emailSender }).execute(input)
    );

  it('should send the message to the configured contact email', async () => {
    await testingEnvironment.setUp({ settings: [{ contactEmail: 'contact@uwazi.com' }] });

    await sendMessage({
      name: 'Bruce Wayne',
      email: 'bruce@wayne.com',
      message: 'I want to contact you.',
    });

    expect(sent).toEqual([
      {
        to: 'contact@uwazi.com',
        subject: 'Contact mesage from Bruce Wayne bruce@wayne.com',
        text: 'I want to contact you.',
      },
    ]);
  });

  it('should throw when no contact email is configured', async () => {
    await testingEnvironment.setUp({ settings: [{}] });

    await expect(
      sendMessage({
        name: 'Bruce Wayne',
        email: 'bruce@wayne.com',
        message: 'I want to contact you.',
      })
    ).rejects.toThrow('Contact email is not configured');

    expect(sent).toEqual([]);
  });
});
