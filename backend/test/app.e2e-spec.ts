import request from 'supertest';
import { AppError } from '../src/common/errors/app-error';
import { ErrorCode } from '../src/common/errors/error-codes';
import { DEFAULT_ERROR_MESSAGES } from '../src/common/errors/error-codes';
import { createE2eApp, type E2eApp, defaultLlmResult } from './helpers/e2e-app';

const ALLOWED_ORIGIN = 'http://localhost:5173';
const DENIED_ORIGIN = 'https://evil.example';

describe('API (e2e)', () => {
  let e2e: E2eApp;

  afterEach(async () => {
    if (e2e?.nestApp) {
      await e2e.nestApp.close();
    }
  });

  describe('GET /api/health', () => {
    beforeEach(async () => {
      e2e = await createE2eApp();
    });

    it('returns ok', async () => {
      const response = await request(e2e.expressApp)
        .get('/api/health')
        .expect(200);
      expect(response.body).toEqual({ status: 'ok' });
    });
  });

  describe('POST /api/summarize', () => {
    beforeEach(async () => {
      e2e = await createE2eApp();
    });

    it('returns 200 with contract shape on success', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .set('Origin', ALLOWED_ORIGIN)
        .send({ text: 'Договорились о релизе в пятницу.' })
        .expect(200);

      expect(response.body).toEqual({
        summary: defaultLlmResult.summary,
        tasks: defaultLlmResult.tasks,
        cached: false,
      });
      expect(e2e.llmSummarize).toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for empty text', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: '' })
        .expect(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Введите текст встречи.',
        },
      });
    });

    it('returns VALIDATION_ERROR for whitespace-only text', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: '  \n\t  ' })
        .expect(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Введите текст встречи.',
        },
      });
    });

    it('returns VALIDATION_ERROR when text is too long', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 'a'.repeat(50_001) })
        .expect(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Текст слишком длинный: максимум 50 000 символов.',
        },
      });
    });

    it('returns VALIDATION_ERROR when text has wrong type', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 123 })
        .expect(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Введите текст встречи.',
        },
      });
    });

    it('returns VALIDATION_ERROR for malformed JSON', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .set('Content-Type', 'application/json')
        .send('{ not-json')
        .expect(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Некорректный формат запроса.',
        },
      });
    });

    it('returns PAYLOAD_TOO_LARGE when body exceeds 256 KB', async () => {
      const large = 'x'.repeat(256 * 1024 + 1);
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ text: large }))
        .expect(413);
      expect(response.body).toEqual({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Слишком большой запрос.',
        },
      });
    });

    it('returns 429 RATE_LIMITED with Retry-After header', async () => {
      await e2e.nestApp.close();
      e2e = await createE2eApp({
        rateLimitDecision: { allowed: false, retryAfterSec: 37 },
      });

      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 'Любой текст' })
        .expect(429);

      expect(response.headers['retry-after']).toBe('37');
      expect(response.body).toEqual({
        error: {
          code: 'RATE_LIMITED',
          message: 'Слишком много запросов. Попробуйте через минуту.',
        },
      });
    });

    it('returns contract error format for LLM 5xx (502)', async () => {
      await e2e.nestApp.close();
      const failingLlm = jest
        .fn()
        .mockRejectedValue(new AppError(ErrorCode.LLM_ERROR, 502));
      e2e = await createE2eApp({ llmSummarize: failingLlm });

      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 'Текст встречи' })
        .expect(502);

      expect(response.body).toEqual({
        error: {
          code: 'LLM_ERROR',
          message: DEFAULT_ERROR_MESSAGES.LLM_ERROR,
        },
      });
    });

    it('returns contract error format for unexpected 500', async () => {
      await e2e.nestApp.close();
      const failingLlm = jest
        .fn()
        .mockRejectedValue(new Error('unexpected blowup'));
      e2e = await createE2eApp({ llmSummarize: failingLlm });

      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 'Текст встречи' })
        .expect(500);

      expect(response.body).toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR,
        },
      });
    });
  });

  describe('CORS', () => {
    beforeEach(async () => {
      e2e = await createE2eApp();
    });

    it('allows preflight from configured origin', async () => {
      const response = await request(e2e.expressApp)
        .options('/api/summarize')
        .set('Origin', ALLOWED_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe(
        ALLOWED_ORIGIN,
      );
      expect(response.headers['access-control-allow-methods']).toContain(
        'POST',
      );
    });

    it('denies preflight from unknown origin', async () => {
      const response = await request(e2e.expressApp)
        .options('/api/summarize')
        .set('Origin', DENIED_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type');

      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
