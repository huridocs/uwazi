import request from 'supertest';
import { setUpApp } from '#api/utils/testingRoutes.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import contactRoutes from '../routes.js';
import { SendContactMessageFactory } from '../SendContactMessageFactory.js';

jest.mock('../../utils/languageMiddleware.ts', () => (_req, _res, next) => {
  next();
});

jest.mock('../../core/infrastructure/express/captcha/CaptchaMiddleware.ts', () => ({
  captchaMiddleware: () => (_req, _res, next) => {
    next();
  },
}));

describe('contact', () => {
  const app = setUpApp(contactRoutes);

  beforeAll(async () => {
    await testingEnvironment.setTenant();
    testingEnvironment.setRequestId();
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe('POST', () => {
    let body;
    beforeEach(() => {
      body = { name: 'Bruce Wayne', email: 'notbatman@wayne.com', message: 'I want to donate!' };
    });

    it('should send an email', async () => {
      const execute = jest.fn().mockResolvedValue(undefined);
      jest.spyOn(SendContactMessageFactory, 'default').mockReturnValue({ execute });
      const response = await request(app).post('/api/contact').send(body);
      expect(response.text).toContain('ok');
      expect(execute).toHaveBeenCalledWith(body);
    });

    it('should next with error if sending email failed', async () => {
      jest.spyOn(SendContactMessageFactory, 'default').mockReturnValue({
        execute: jest.fn().mockRejectedValue(new Error('sending failed')),
      });
      const response = await request(app).post('/api/contact').send(body);
      expect(response.status).not.toBe(200);
    });

    describe('validation', () => {
      it('should not validate with missing requried properties properties', async () => {
        body = {};
        const response = await request(app).post('/api/contact').send(body);
        expect(response.text).toContain('validation failed');
      });

      it('should be an e-mail', async () => {
        body.email = 'wrong format';
        const response = await request(app).post('/api/contact').send(body);
        expect(response.text).toContain('validation failed');
      });
    });
  });
});
