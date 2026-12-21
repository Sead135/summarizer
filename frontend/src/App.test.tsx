import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { renderWithProviders } from './test/render'

const API_URL = 'http://api.test'

function mockJsonResponse(
  body: unknown,
  init: { ok: boolean; status: number },
) {
  return {
    ok: init.ok,
    status: init.status,
    text: async () => JSON.stringify(body),
  }
}

describe('App summarize flow', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', API_URL)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('hides composer and shows skeleton plus back while pending', async () => {
    const user = userEvent.setup()
    let resolveFetch!: (value: unknown) => void
    const pending = new Promise((resolve) => {
      resolveFetch = resolve
    })

    vi.stubGlobal(
      'fetch',
      vi.fn(() => pending),
    )

    renderWithProviders(<App />)

    const textarea = screen.getByLabelText('Текст встречи')
    await user.type(textarea, 'Текст встречи')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(textarea.closest('.composer-shell')).toHaveAttribute(
        'aria-hidden',
        'true',
      )
    })
    expect(screen.getByLabelText('Загрузка результата')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Назад' })).toBeInTheDocument()

    resolveFetch(
      mockJsonResponse(
        {
          summary: 'Итог.',
          tasks: [],
          cached: false,
        },
        { ok: true, status: 200 },
      ),
    )

    await waitFor(() => {
      expect(
        screen.queryByLabelText('Загрузка результата'),
      ).not.toBeInTheDocument()
    })
    expect(textarea.closest('.composer-shell')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('back button restores the composer and clears the input', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          mockJsonResponse(
            { summary: 'Итог.', tasks: [], cached: false },
            { ok: true, status: 200 },
          ),
        ),
    )

    renderWithProviders(<App />)

    const textarea = screen.getByLabelText(
      'Текст встречи',
    ) as HTMLTextAreaElement
    await user.type(textarea, 'Текст встречи')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Краткое содержание' }),
      ).toBeInTheDocument()
    })
    expect(textarea.closest('.composer-shell')).toHaveAttribute(
      'aria-hidden',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Назад' }))

    await waitFor(() => {
      expect(textarea.closest('.composer-shell')).not.toHaveAttribute(
        'aria-hidden',
        'true',
      )
    })
    expect(textarea).toBeVisible()
    expect(textarea.value).toBe('')
    expect(
      screen.queryByRole('heading', { name: 'Краткое содержание' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Назад' }),
    ).not.toBeInTheDocument()
  })

  it('back during loading restores the composer and ignores the late response', async () => {
    const user = userEvent.setup()
    let resolveFetch!: (value: unknown) => void
    const pending = new Promise((resolve) => {
      resolveFetch = resolve
    })

    vi.stubGlobal(
      'fetch',
      vi.fn(() => pending),
    )

    renderWithProviders(<App />)

    const textarea = screen.getByLabelText(
      'Текст встречи',
    ) as HTMLTextAreaElement
    await user.type(textarea, 'Текст встречи')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Назад' })).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Назад' }))

    await waitFor(() => {
      expect(textarea).toBeVisible()
    })
    expect(textarea.value).toBe('')
    expect(
      screen.queryByLabelText('Загрузка результата'),
    ).not.toBeInTheDocument()

    resolveFetch(
      mockJsonResponse(
        { summary: 'Поздний итог.', tasks: [], cached: false },
        { ok: true, status: 200 },
      ),
    )

    await waitFor(() => {
      expect(textarea).toBeVisible()
    })
    expect(screen.queryByText('Поздний итог.')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Краткое содержание' }),
    ).not.toBeInTheDocument()
  })

  it('stops job polling when back is pressed during loading', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (String(url).includes('/jobs/')) {
        return mockJsonResponse(
          { status: 'running' },
          { ok: true, status: 200 },
        )
      }
      return mockJsonResponse(
        { jobId: '2c1a0b7e-4d3f-4a91-9c2e-7b6f1d8a0e55', status: 'queued' },
        { ok: true, status: 202 },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<App />)

    const textarea = screen.getByLabelText('Текст встречи')
    await user.type(textarea, 'Текст встречи')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).includes('/jobs/')),
      ).toBe(true)
    })

    await user.click(screen.getByRole('button', { name: 'Назад' }))

    await waitFor(() => {
      expect(textarea).toBeVisible()
    })

    const callsAfterBack = fetchMock.mock.calls.length
    await new Promise((resolve) => setTimeout(resolve, 3500))

    expect(fetchMock).toHaveBeenCalledTimes(callsAfterBack)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      fetchMock.mock.calls
        .filter(([url]) => String(url).includes('/jobs/'))
        .every(([, init]) => init?.signal instanceof AbortSignal),
    ).toBe(true)
  })

  it('renders summary and tasks; copy button writes plain text', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        mockJsonResponse(
          {
            summary: 'Обсудили релиз.',
            tasks: [
              { title: 'Подготовить макет', assignee: 'Аня', deadline: null },
              { title: 'Проверить форму', assignee: null, deadline: null },
            ],
            cached: true,
          },
          { ok: true, status: 200 },
        ),
      ),
    )

    renderWithProviders(<App />)

    await user.type(screen.getByLabelText('Текст встречи'), 'встреча')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Краткое содержание' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('heading', { name: 'Задачи' }),
      ).toBeInTheDocument()
    })

    expect(screen.getByText('Обсудили релиз.')).toBeInTheDocument()
    expect(screen.queryByText('Из кэша')).not.toBeInTheDocument()
    expect(screen.getByText('Исполнитель:')).toBeInTheDocument()
    expect(screen.getByText('Аня')).toBeInTheDocument()
    expect(screen.queryByText('Срок:')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Копировать' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Копировать' }))

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Скопировано' }),
      ).toBeInTheDocument()
    })
  })

  it('shows explicit message when tasks list is empty', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          mockJsonResponse(
            { summary: 'Только обсуждение.', tasks: [], cached: false },
            { ok: true, status: 200 },
          ),
        ),
    )

    renderWithProviders(<App />)

    await user.type(screen.getByLabelText('Текст встречи'), 'встреча')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(
        screen.getByText('На встрече не обсуждались задачи.'),
      ).toBeInTheDocument()
    })
  })

  it('on error restores composer with text and shows toast; retry via process', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(
          {
            error: {
              code: 'LLM_ERROR',
              message: 'Не удалось обработать текст. Попробуйте ещё раз.',
            },
          },
          { ok: false, status: 502 },
        ),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(
          { summary: 'Готово.', tasks: [], cached: false },
          { ok: true, status: 200 },
        ),
      )

    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<App />)

    const textarea = screen.getByLabelText(
      'Текст встречи',
    ) as HTMLTextAreaElement
    await user.type(textarea, 'Важный текст встречи')
    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Ошибка анализа')
      expect(
        screen.getByText('Не удалось обработать текст. Попробуйте ещё раз.'),
      ).toBeInTheDocument()
    })

    expect(textarea).toBeVisible()
    expect(textarea.value).toBe('Важный текст встречи')

    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    await waitFor(() => {
      expect(screen.getByText('Готово.')).toBeInTheDocument()
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/api/summarize`,
      expect.objectContaining({
        body: JSON.stringify({ text: 'Важный текст встречи' }),
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/api/summarize`,
      expect.objectContaining({
        body: JSON.stringify({ text: 'Важный текст встречи' }),
      }),
    )
  })

  it('keeps composer visible after file load without starting analysis', async () => {
    renderWithProviders(<App />)

    const vtt = `WEBVTT

00:00:01.000 --> 00:00:04.000
Только файл.
`
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement
    const file = new File([vtt], 'meet.vtt', { type: 'text/vtt' })
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByLabelText('Текст встречи')).toBeVisible()
    })
    expect(screen.getByDisplayValue('Только файл.')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Назад' }),
    ).not.toBeInTheDocument()
  })
})
