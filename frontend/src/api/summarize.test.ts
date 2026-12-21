import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ApiError,
  CLIENT_ERROR_CODE,
  FALLBACK_ERROR_MESSAGE,
  summarize,
} from './summarize'

const API_URL = 'http://api.test'
const JOB_ID = '2c1a0b7e-4d3f-4a91-9c2e-7b6f1d8a0e55'

function mockResponse(
  body: unknown,
  init: { ok: boolean; status: number },
): {
  ok: boolean
  status: number
  text: () => Promise<string>
} {
  return {
    ok: init.ok,
    status: init.status,
    text: async () => JSON.stringify(body),
  }
}

describe('summarize API client', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', API_URL)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('throws ApiError with contract code and message on API error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockResponse(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Введите текст встречи.',
            },
          },
          { ok: false, status: 400 },
        ),
      ),
    )

    await expect(summarize('   ')).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(ApiError)
      const apiError = error as ApiError
      expect(apiError.code).toBe('VALIDATION_ERROR')
      expect(apiError.message).toBe('Введите текст встречи.')
      return true
    })
  })

  it('throws fallback message when fetch fails (network)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    )

    await expect(summarize('текст')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE,
      message: FALLBACK_ERROR_MESSAGE,
    })
  })

  it('throws fallback message when error response body is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        text: async () => '<html>Bad Gateway</html>',
      }),
    )

    await expect(summarize('текст')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE,
      message: FALLBACK_ERROR_MESSAGE,
    })
  })

  it('throws fallback message when error JSON has unexpected shape', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          mockResponse({ message: 'oops' }, { ok: false, status: 500 }),
        ),
    )

    await expect(summarize('текст')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE,
      message: FALLBACK_ERROR_MESSAGE,
    })
  })

  it('throws fallback message when success JSON has unexpected shape', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          mockResponse(
            { summary: 'ok', cached: 'yes' },
            { ok: true, status: 200 },
          ),
        ),
    )

    await expect(summarize('текст')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE,
      message: FALLBACK_ERROR_MESSAGE,
    })
  })

  it('returns parsed response on cache hit (200)', async () => {
    const payload = {
      summary: 'Итог встречи.',
      tasks: [{ title: 'Задача', assignee: null, deadline: null }],
      cached: true,
    }

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(mockResponse(payload, { ok: true, status: 200 })),
    )

    await expect(summarize('текст встречи')).resolves.toEqual(payload)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(`${API_URL}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'текст встречи' }),
    })
  })

  it('polls job status after 202 until done', async () => {
    const donePayload = {
      status: 'done',
      summary: 'Готово.',
      tasks: [],
      cached: false,
    }

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse(
          { jobId: JOB_ID, status: 'queued' },
          { ok: true, status: 202 },
        ),
      )
      .mockResolvedValueOnce(
        mockResponse({ status: 'queued' }, { ok: true, status: 200 }),
      )
      .mockResolvedValueOnce(
        mockResponse({ status: 'running' }, { ok: true, status: 200 }),
      )
      .mockResolvedValueOnce(
        mockResponse(donePayload, { ok: true, status: 200 }),
      )

    vi.stubGlobal('fetch', fetchMock)

    const promise = summarize('текст встречи')

    await vi.advanceTimersByTimeAsync(1500)
    await vi.advanceTimersByTimeAsync(1500)

    await expect(promise).resolves.toEqual({
      summary: 'Готово.',
      tasks: [],
      cached: false,
    })

    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/api/summarize`,
      expect.objectContaining({ method: 'POST' }),
    )
    for (let i = 2; i <= 4; i++) {
      expect(fetchMock).toHaveBeenNthCalledWith(
        i,
        `${API_URL}/api/summarize/jobs/${JOB_ID}`,
      )
    }
  })

  it('throws ApiError with contract message when job failed', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse(
          { jobId: JOB_ID, status: 'queued' },
          { ok: true, status: 202 },
        ),
      )
      .mockResolvedValueOnce(
        mockResponse(
          {
            status: 'failed',
            error: {
              code: 'LLM_ERROR',
              message: 'Не удалось обработать текст. Попробуйте ещё раз.',
            },
          },
          { ok: true, status: 200 },
        ),
      )

    vi.stubGlobal('fetch', fetchMock)

    await expect(summarize('текст')).rejects.toMatchObject({
      code: 'LLM_ERROR',
      message: 'Не удалось обработать текст. Попробуйте ещё раз.',
    })
  })

  it('throws JOB_NOT_FOUND when job GET returns 404', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse(
          { jobId: JOB_ID, status: 'queued' },
          { ok: true, status: 202 },
        ),
      )
      .mockResolvedValueOnce(
        mockResponse(
          {
            error: {
              code: 'JOB_NOT_FOUND',
              message: 'Задача не найдена.',
            },
          },
          { ok: false, status: 404 },
        ),
      )

    vi.stubGlobal('fetch', fetchMock)

    await expect(summarize('текст')).rejects.toMatchObject({
      code: 'JOB_NOT_FOUND',
      message: 'Задача не найдена.',
    })
  })

  it('stops polling when the request is aborted', async () => {
    const controller = new AbortController()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse(
          { jobId: JOB_ID, status: 'queued' },
          { ok: true, status: 202 },
        ),
      )
      .mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError')
        }
        if (url.includes('/jobs/')) {
          return mockResponse({ status: 'running' }, { ok: true, status: 200 })
        }
        throw new Error('unexpected fetch')
      })

    vi.stubGlobal('fetch', fetchMock)

    const promise = summarize('текст', controller.signal)
    const rejection = expect(promise).rejects.toMatchObject({
      name: 'AbortError',
    })

    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    controller.abort()
    await rejection

    const callsAfterAbort = fetchMock.mock.calls.length
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fetchMock).toHaveBeenCalledTimes(callsAfterAbort)
  })

  it('throws LLM_TIMEOUT when polling exceeds client deadline', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockResponse(
          { jobId: JOB_ID, status: 'queued' },
          { ok: true, status: 202 },
        ),
      )
      .mockImplementation(async (url: string) => {
        if (url.includes('/jobs/')) {
          return mockResponse({ status: 'running' }, { ok: true, status: 200 })
        }
        throw new Error('unexpected fetch')
      })

    vi.stubGlobal('fetch', fetchMock)

    const promise = summarize('текст')

    const rejection = expect(promise).rejects.toMatchObject({
      code: 'LLM_TIMEOUT',
      message: 'Обработка заняла слишком много времени. Попробуйте ещё раз.',
    })

    await vi.advanceTimersByTimeAsync(120_000)

    await rejection
  })
})
