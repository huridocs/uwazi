import express from 'express';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import superagent from 'superagent';
import { ExternalServiceError } from '#errors';
import type { HttpClient } from '#api/common.v2/contracts/HttpClient.js';
import {
  InvalidTranslationResponseError,
  TranslationServiceRequestError,
} from '../../domain/errors.js';
import { ExternalTranslationService } from '../ExternalTranslationService.js';

const createHttpClient = (onPost?: (timeoutMs?: number) => void): HttpClient => ({
  async get<Response>(input: { url: string }) {
    const response = await superagent.get(input.url);
    return response.body as Response;
  },
  async postJson<Response>(input: { url: string; body: string | object; timeoutMs?: number }) {
    onPost?.(input.timeoutMs);
    const request = superagent.post(input.url).send(input.body);
    if (input.timeoutMs !== undefined) {
      request.timeout(input.timeoutMs);
    }
    const response = await request;
    return response.body as Response;
  },
  async delete(input: { url: string; body?: string | object }) {
    const request = superagent.delete(input.url);
    if (input.body !== undefined) {
      request.send(input.body);
    }
    await request;
  },
  postFormData: jest.fn(),
});

describe('ExternalTranslationService', () => {
  const app = express();
  let server: Server, baseUrl: string, lastTimeoutMs: number | undefined;
  const httpClient = createHttpClient(timeoutMs => {
    lastTimeoutMs = timeoutMs;
  });

  beforeAll(async () => {
    app.use(express.json());
    app.post('/translate/text', (req, res) => {
      const { text, language_from, language_to } = req.body;
      if (text === 'error') {
        res.status(500).json({ detail: 'translation failed' });
        return;
      }
      if (text === 'invalid') {
        res.status(422).json({ detail: 'unknown language' });
        return;
      }
      res.status(200).json({
        translated_text: `[${language_from}->${language_to}] ${text}`,
      });
    });

    await new Promise<void>(resolve => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close(error => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  });

  beforeEach(() => {
    lastTimeoutMs = undefined;
  });

  it('should send medium-length text to /translate/text in the JSON body', async () => {
    const service = new ExternalTranslationService({ url: baseUrl, httpClient });
    const text = 'medium-length text '.repeat(150);

    const result = await service.translate({
      text,
      language_from: 'es',
      language_to: 'ar',
    });

    expect(result).toEqual({ translated_text: `[es->ar] ${text}` });
    expect(lastTimeoutMs).toBe(60_000);
  });

  it('should throw InvalidTranslationResponseError when translated_text is missing', async () => {
    app.post('/translate-empty', (_req, res) => {
      res.status(200).json({});
    });

    const service = new ExternalTranslationService({
      url: baseUrl,
      httpClient,
      translatePath: '/translate-empty',
    });

    await expect(
      service.translate({
        text: 'hola',
        language_from: 'es',
        language_to: 'ar',
      })
    ).rejects.toBeInstanceOf(InvalidTranslationResponseError);
  });

  it('should report the service as unavailable when it fails on its side', async () => {
    const service = new ExternalTranslationService({ url: baseUrl, httpClient });

    const error = await service
      .translate({ text: 'error', language_from: 'en', language_to: 'es' })
      .catch(e => e);

    expect(error).toBeInstanceOf(ExternalServiceError);
    expect(error).toMatchObject({
      service: 'translation',
      code: 'translationService.service_unavailable',
      template: 'The translation service is unavailable',
      cause: { status: 500 },
    });
  });

  it('should report the service as unavailable when it does not answer in time', async () => {
    const timeout = Object.assign(new Error('Timeout of 60000ms exceeded'), {
      timeout: 60000,
      code: 'ECONNABORTED',
    });
    const failingClient: HttpClient = {
      ...httpClient,
      postJson: async () => {
        throw timeout;
      },
    };
    const service = new ExternalTranslationService({ url: baseUrl, httpClient: failingClient });

    const error = await service
      .translate({ text: 'hola', language_from: 'es', language_to: 'ar' })
      .catch(e => e);

    expect(error).toBeInstanceOf(ExternalServiceError);
    expect(error.cause).toBe(timeout);
  });

  it('should keep why the service refused the request in the cause, out of the text', async () => {
    const service = new ExternalTranslationService({ url: baseUrl, httpClient });

    const error = await service
      .translate({ text: 'invalid', language_from: 'en', language_to: 'es' })
      .catch(e => e);

    expect(error).toBeInstanceOf(TranslationServiceRequestError);
    expect(error).toMatchObject({
      message: 'Translation service request failed',
      cause: { status: 422 },
    });
  });
});
