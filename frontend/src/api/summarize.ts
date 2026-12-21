export type Task = {
  title: string
  assignee: string | null
  deadline: string | null
}

export type SummarizeResponse = {
  summary: string
  tasks: Task[]
  cached: boolean
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'LLM_ERROR'
  | 'LLM_UNAVAILABLE'
  | 'LLM_TIMEOUT'
  | 'INTERNAL_ERROR'
  | 'JOB_NOT_FOUND'

/** Shown when the network fails or the response is not in the API contract shape. */
export const FALLBACK_ERROR_MESSAGE =
  'Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.'

export const CLIENT_ERROR_CODE = 'CLIENT_ERROR' as const

const POLL_INTERVAL_MS = 1500
const POLL_DEADLINE_MS = 120_000

const CLIENT_POLL_TIMEOUT_MESSAGE =
  'Обработка заняла слишком много времени. Попробуйте ещё раз.'

export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

type SummarizeAccepted = {
  jobId: string
  status: 'queued'
}

type JobPending = {
  status: 'queued' | 'running'
}

type JobFailed = {
  status: 'failed'
  error: { code: string; message: string }
}

function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_URL
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
  }
  return raw.replace(/\/$/, '')
}

function parseContractError(data: unknown): ApiError | null {
  if (typeof data !== 'object' || data === null) {
    return null
  }
  const envelope = data as Record<string, unknown>
  const error = envelope.error
  if (typeof error !== 'object' || error === null) {
    return null
  }
  const record = error as Record<string, unknown>
  if (typeof record.code !== 'string' || typeof record.message !== 'string') {
    return null
  }
  return new ApiError(record.code, record.message)
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const task = value as Record<string, unknown>
  return (
    typeof task.title === 'string' &&
    (typeof task.assignee === 'string' || task.assignee === null) &&
    (typeof task.deadline === 'string' || task.deadline === null)
  )
}

function parseSummarizeResponse(data: unknown): SummarizeResponse | null {
  if (typeof data !== 'object' || data === null) {
    return null
  }
  const body = data as Record<string, unknown>
  if (typeof body.summary !== 'string' || typeof body.cached !== 'boolean') {
    return null
  }
  if (!Array.isArray(body.tasks) || !body.tasks.every(isTask)) {
    return null
  }
  return {
    summary: body.summary,
    tasks: body.tasks,
    cached: body.cached,
  }
}

function parseSummarizeAccepted(data: unknown): SummarizeAccepted | null {
  if (typeof data !== 'object' || data === null) {
    return null
  }
  const body = data as Record<string, unknown>
  if (typeof body.jobId !== 'string' || body.status !== 'queued') {
    return null
  }
  return { jobId: body.jobId, status: 'queued' }
}

function parseJobStatus(
  data: unknown,
): JobPending | (SummarizeResponse & { status: 'done' }) | JobFailed | null {
  if (typeof data !== 'object' || data === null) {
    return null
  }
  const body = data as Record<string, unknown>
  if (body.status === 'queued' || body.status === 'running') {
    return { status: body.status }
  }
  if (body.status === 'failed') {
    const error = body.error
    if (typeof error !== 'object' || error === null) {
      return null
    }
    const record = error as Record<string, unknown>
    if (typeof record.code !== 'string' || typeof record.message !== 'string') {
      return null
    }
    return {
      status: 'failed',
      error: { code: record.code, message: record.message },
    }
  }
  if (body.status === 'done') {
    const result = parseSummarizeResponse(data)
    return result ? { ...result, status: 'done' } : null
  }
  return null
}

async function readResponseJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text.trim() === '') {
    return null
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    function onAbort() {
      clearTimeout(timer)
      reject(signal?.reason)
    }

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function fetchJson(
  url: string,
  init?: RequestInit,
  signal?: AbortSignal,
): Promise<{
  response: Response
  data: unknown
}> {
  const requestInit = signal ? { ...init, signal } : init
  let response: Response
  try {
    response = requestInit ? await fetch(url, requestInit) : await fetch(url)
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
  }

  const data = await readResponseJson(response)

  if (data === undefined) {
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
  }

  return { response, data }
}

async function pollJobUntilDone(
  baseUrl: string,
  jobId: string,
  startedAt: number,
  signal?: AbortSignal,
): Promise<SummarizeResponse> {
  const jobUrl = `${baseUrl}/api/summarize/jobs/${jobId}`

  while (Date.now() - startedAt < POLL_DEADLINE_MS) {
    signal?.throwIfAborted()
    const { response, data } = await fetchJson(jobUrl, undefined, signal)

    if (!response.ok) {
      const contractError = parseContractError(data)
      if (contractError) {
        throw contractError
      }
      throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
    }

    const status = parseJobStatus(data)
    if (!status) {
      throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
    }

    if (status.status === 'failed') {
      throw new ApiError(status.error.code, status.error.message)
    }

    if (status.status === 'done') {
      const { summary, tasks, cached } = status
      return { summary, tasks, cached }
    }

    await sleep(POLL_INTERVAL_MS, signal)
  }

  throw new ApiError('LLM_TIMEOUT', CLIENT_POLL_TIMEOUT_MESSAGE)
}

export async function summarize(
  text: string,
  signal?: AbortSignal,
): Promise<SummarizeResponse> {
  const baseUrl = getApiBaseUrl()
  const startedAt = Date.now()
  const { response, data } = await fetchJson(
    `${baseUrl}/api/summarize`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    },
    signal,
  )

  if (response.status === 202) {
    const accepted = parseSummarizeAccepted(data)
    if (!accepted) {
      throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
    }
    signal?.throwIfAborted()
    return pollJobUntilDone(baseUrl, accepted.jobId, startedAt, signal)
  }

  if (!response.ok) {
    const contractError = parseContractError(data)
    if (contractError) {
      throw contractError
    }
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
  }

  const parsed = parseSummarizeResponse(data)
  if (!parsed) {
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
  }

  return parsed
}
