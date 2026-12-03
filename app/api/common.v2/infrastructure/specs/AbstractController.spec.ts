import { z, ZodError } from 'zod';
import { ValidationError } from '#errors';

import { AbstractController } from '../AbstractController.js';

const Schema = z.object({
  name: z.string(),
  values: z.array(z.object({ label: z.string() })),
});

class TestController extends AbstractController {
  // eslint-disable-next-line class-methods-use-this
  protected async handle(): Promise<void> {
    Schema.parse({ values: [{ label: 1 }] });
  }
}

describe('AbstractController', () => {
  it('should catch and map a zod error to a ValidationError', async () => {
    const controller = new TestController({
      request: undefined as any,
      response: undefined as any,
    });

    const promise = controller.handleAsync();
    await expect(promise).rejects.toThrow(ValidationError);
    await expect(promise).rejects.toMatchObject({
      message: 'validation failed',
      errors: [
        { pointer: '/name', code: 'invalid_type', message: 'Required' },
        {
          pointer: '/values/0/label',
          code: 'invalid_type',
          message: 'Expected string, received number',
        },
      ],
      cause: expect.any(ZodError),
    });
  });

  it('should rethrow other errors', async () => {
    const error = new Error('Test error');

    const controller = new TestController({
      request: undefined as any,
      response: undefined as any,
    });

    (controller as any).handle = () => {
      throw error;
    };

    const promise = controller.handleAsync();

    await expect(promise).rejects.toThrow(Error);
    await expect(promise).rejects.toMatchObject(error);
  });
});
