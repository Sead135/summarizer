import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ApiError,
  CLIENT_ERROR_CODE,
  FALLBACK_ERROR_MESSAGE,
  summarize,
} from './summarize'

const API_URL = 'http://api.test'

describe('summarize API client', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', API_URL)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('throws ApiError with contract code and message on API error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () =>
          JSON.stringify({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Введите текст встречи.',
            },
          }),
      }),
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
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => JSON.stringify({ message: 'oops' }),
      }),
    )

    await expect(summarize('текст')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE,
      message: FALLBACK_ERROR_MESSAGE,
    })
  })

  it('throws fallback message when success JSON has unexpected shape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ summary: 'ok', cached: 'yes' }),
      }),
    )

    await expect(summarize('текст')).rejects.toMatchObject({
      code: CLIENT_ERROR_CODE,
      message: FALLBACK_ERROR_MESSAGE,
    })
  })

  it('returns parsed response on success', async () => {
    const payload = {
      summary: 'Итог встречи.',
      tasks: [{ title: 'Задача', assignee: null, deadline: null }],
      cached: false,
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(payload),
      }),
    )

    await expect(summarize('текст встречи')).resolves.toEqual(payload)

    expect(fetch).toHaveBeenCalledWith(`${API_URL}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'текст встречи' }),
    })
  })
})
