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

/** Shown when the network fails or the response is not in the API contract shape. */
export const FALLBACK_ERROR_MESSAGE =
  'Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.'

export const CLIENT_ERROR_CODE = 'CLIENT_ERROR' as const

export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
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

export async function summarize(text: string): Promise<SummarizeResponse> {
  const baseUrl = getApiBaseUrl()
  let response: Response

  try {
    response = await fetch(`${baseUrl}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
  } catch {
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
  }

  const data = await readResponseJson(response)

  if (data === undefined) {
    throw new ApiError(CLIENT_ERROR_CODE, FALLBACK_ERROR_MESSAGE)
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
