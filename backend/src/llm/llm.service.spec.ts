import type { AppConfig } from '../config/env.schema';
import { LlmService } from './llm.service';

const validPayload = {
  summary: 'Summary text',
  tasks: [{ title: 'Task', assignee: 'Аня', deadline: null }],
};

function mockConfig(): AppConfig {
  return {
    openRouterApiKey: 'test-key',
    openRouterModel: 'deepseek/deepseek-chat',
    llmTimeoutMs: 5000,
    databaseUrl: 'postgresql://test',
    allowedOrigins: [],
    rateLimitMax: 10,
    rateLimitWindowSec: 60,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

describe('LlmService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('returns valid parsed output', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse({
        choices: [{ message: { content: JSON.stringify(validPayload) } }],
      }),
    );
    const service = new LlmService(mockConfig());
    await expect(service.summarize('text')).resolves.toEqual(validPayload);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('retries once on invalid output then succeeds', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          choices: [{ message: { content: '{"summary":"","tasks":[]}' } }],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          choices: [{ message: { content: JSON.stringify(validPayload) } }],
        }),
      );
    const service = new LlmService(mockConfig());
    await expect(service.summarize('text')).resolves.toEqual(validPayload);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('throws LLM_ERROR when output is invalid twice', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse({
        choices: [{ message: { content: '{"summary":"","tasks":[]}' } }],
      }),
    );
    const service = new LlmService(mockConfig());
    await expect(service.summarize('text')).rejects.toMatchObject({
      code: 'LLM_ERROR',
      statusCode: 502,
    });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('maps provider 404 to LLM_UNAVAILABLE', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse({ error: { message: 'model not found' } }, 404),
      );
    const service = new LlmService(mockConfig());
    await expect(service.summarize('text')).rejects.toMatchObject({
      code: 'LLM_UNAVAILABLE',
      statusCode: 503,
    });
  });

  it('maps provider 429 to LLM_UNAVAILABLE', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        jsonResponse({ error: { message: 'rate limited' } }, 429),
      );
    const service = new LlmService(mockConfig());
    await expect(service.summarize('text')).rejects.toMatchObject({
      code: 'LLM_UNAVAILABLE',
      statusCode: 503,
    });
  });

  it('maps abort to LLM_TIMEOUT', async () => {
    global.fetch = jest.fn().mockImplementation((_url, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });
    const service = new LlmService({
      ...mockConfig(),
      llmTimeoutMs: 1,
    });
    await expect(service.summarize('text')).rejects.toMatchObject({
      code: 'LLM_TIMEOUT',
      statusCode: 504,
    });
  });

  it('falls back to json_object when json_schema is rejected', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { message: 'response_format json_schema unsupported' } },
          400,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          choices: [{ message: { content: JSON.stringify(validPayload) } }],
        }),
      );
    const service = new LlmService(mockConfig());
    await expect(service.summarize('text')).resolves.toEqual(validPayload);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    const fetchMock = global.fetch as jest.MockedFunction<typeof fetch>;
    const secondCallOptions = fetchMock.mock.calls[1]?.[1] as RequestInit;
    const secondBody = JSON.parse(secondCallOptions.body as string) as {
      response_format: { type: string };
    };
    expect(secondBody.response_format.type).toBe('json_object');
  });
});
