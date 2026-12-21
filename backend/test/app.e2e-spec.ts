import request from 'supertest';
import { AppError } from '../src/common/errors/app-error';
import { ErrorCode } from '../src/common/errors/error-codes';
import { DEFAULT_ERROR_MESSAGES } from '../src/common/errors/error-codes';
import {
  createE2eApp,
  defaultLlmResult,
  pollUntilDone,
  type E2eApp,
} from './helpers/e2e-app';
import { MemorySummarizeRepository } from './helpers/memory-summarize.repository';

const ALLOWED_ORIGIN = 'http://localhost:5173';
const DENIED_ORIGIN = 'https://evil.example';

type SummarizeAcceptedBody = { jobId: string; status: 'queued' };
type ContractErrorBody = { error: { code: string; message: string } };

function acceptedJobId(body: unknown): string {
  return (body as SummarizeAcceptedBody).jobId;
}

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

    it('returns 202 with jobId on cache miss', async () => {
      const response = await request(e2e.expressApp)
        .post('/api/summarize')
        .set('Origin', ALLOWED_ORIGIN)
        .send({ text: 'Договорились о релизе в пятницу.' })
        .expect(202);

      const accepted = response.body as SummarizeAcceptedBody;
      expect(accepted.status).toBe('queued');
      expect(accepted.jobId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });

    it('polls job until done with contract shape', async () => {
      const post = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 'Новый текст встречи для джобы.' })
        .expect(202);

      const jobId = acceptedJobId(post.body);
      const done = await pollUntilDone(e2e.expressApp, jobId);

      expect(done.status).toBe(200);
      expect(done.body).toEqual({
        status: 'done',
        summary: defaultLlmResult.summary,
        tasks: defaultLlmResult.tasks,
        cached: false,
      });
      expect(e2e.llmSummarize).toHaveBeenCalled();
    });

    it('returns 200 cached true on cache hit', async () => {
      const text = 'Текст для проверки кеша.';
      const first = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text })
        .expect(202);
      await pollUntilDone(e2e.expressApp, acceptedJobId(first.body));

      const second = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text })
        .expect(200);

      expect(second.body).toEqual({
        summary: defaultLlmResult.summary,
        tasks: defaultLlmResult.tasks,
        cached: true,
      });
      expect(e2e.llmSummarize).toHaveBeenCalledTimes(1);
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
  });

  describe('GET /api/summarize/jobs/:jobId', () => {
    it('returns failed status when LLM errors', async () => {
      const failingLlm = jest
        .fn()
        .mockRejectedValue(new AppError(ErrorCode.LLM_ERROR, 502));
      e2e = await createE2eApp({ llmSummarize: failingLlm });

      const post = await request(e2e.expressApp)
        .post('/api/summarize')
        .send({ text: 'Текст встречи' })
        .expect(202);

      const done = await pollUntilDone(
        e2e.expressApp,
        acceptedJobId(post.body),
      );

      expect(done.status).toBe(200);
      expect(done.body).toEqual({
        status: 'failed',
        error: {
          code: 'LLM_ERROR',
          message: DEFAULT_ERROR_MESSAGES.LLM_ERROR,
        },
      });
    });

    it('returns 404 JOB_NOT_FOUND for unknown job', async () => {
      e2e = await createE2eApp();

      const response = await request(e2e.expressApp)
        .get('/api/summarize/jobs/00000000-0000-0000-0000-000000000000')
        .expect(404);

      expect(response.body).toEqual({
        error: {
          code: 'JOB_NOT_FOUND',
          message: DEFAULT_ERROR_MESSAGES.JOB_NOT_FOUND,
        },
      });
    });

    it('is not blocked by rate limit', async () => {
      e2e = await createE2eApp({
        rateLimitDecision: { allowed: false, retryAfterSec: 60 },
      });

      const response = await request(e2e.expressApp)
        .get('/api/summarize/jobs/00000000-0000-0000-0000-000000000000')
        .expect(404);

      expect((response.body as ContractErrorBody).error.code).toBe(
        'JOB_NOT_FOUND',
      );
    });

    it('marks stale queued job as LLM_TIMEOUT', async () => {
      const memory = new MemorySummarizeRepository();
      const staleCreatedAt = new Date(Date.now() - 121_000);
      memory.jobs.set('stale-job', {
        id: 'stale-job',
        cacheKey: 'k',
        status: 'queued',
        result: null,
        errorCode: null,
        createdAt: staleCreatedAt,
        updatedAt: staleCreatedAt,
      });
      e2e = await createE2eApp({ memoryRepository: memory });

      const response = await request(e2e.expressApp)
        .get('/api/summarize/jobs/stale-job')
        .expect(200);

      expect(response.body).toEqual({
        status: 'failed',
        error: {
          code: 'LLM_TIMEOUT',
          message: DEFAULT_ERROR_MESSAGES.LLM_TIMEOUT,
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
