export const MAX_TRANSCRIPT_LENGTH = 50_000
export const MAX_FILE_BYTES = 1024 * 1024

const SUPPORTED_EXTENSIONS = new Set(['.txt', '.md', '.vtt', '.srt'])

export const FILE_TYPE_ERROR_MESSAGE =
  'Неподдерживаемый формат файла. Загрузите .txt, .md, .vtt или .srt.'

export const FILE_SIZE_ERROR_MESSAGE = 'Файл слишком большой: максимум 1 МБ.'

export const FILE_READ_ERROR_MESSAGE = 'Не удалось прочитать файл.'

const TIMESTAMP_LINE =
  /^\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}/

export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  if (dot === -1) {
    return ''
  }
  return fileName.slice(dot).toLowerCase()
}

export function validateTranscriptFile(file: File): string | null {
  const ext = getFileExtension(file.name)
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    return FILE_TYPE_ERROR_MESSAGE
  }
  if (file.size > MAX_FILE_BYTES) {
    return FILE_SIZE_ERROR_MESSAGE
  }
  return null
}

/** Strips cue numbers, timestamps and the WEBVTT header from subtitle formats. */
export function cleanVttOrSrt(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const parts: string[] = []
  let inStyleBlock = false

  for (const line of lines) {
    const trimmed = line.trim()

    if (inStyleBlock) {
      if (trimmed === '') {
        inStyleBlock = false
      }
      continue
    }

    if (
      trimmed === '' ||
      trimmed === 'WEBVTT' ||
      trimmed.startsWith('WEBVTT ')
    ) {
      continue
    }
    if (trimmed.startsWith('NOTE') || trimmed.startsWith('STYLE')) {
      if (trimmed.startsWith('STYLE')) {
        inStyleBlock = true
      }
      continue
    }
    if (TIMESTAMP_LINE.test(trimmed)) {
      continue
    }
    if (/^\d+$/.test(trimmed)) {
      continue
    }

    parts.push(trimmed)
  }

  return parts.join('\n')
}

export async function readTranscriptFile(
  file: File,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const validationError = validateTranscriptFile(file)
  if (validationError) {
    return { ok: false, error: validationError }
  }

  let raw: string
  try {
    raw = await file.text()
  } catch {
    return { ok: false, error: FILE_READ_ERROR_MESSAGE }
  }

  const ext = getFileExtension(file.name)
  const text = ext === '.vtt' || ext === '.srt' ? cleanVttOrSrt(raw) : raw

  return { ok: true, text }
}

export async function applyTranscriptFile(
  file: File | undefined,
  onLoaded: (text: string) => void,
  onError: (message: string) => void,
): Promise<boolean> {
  if (!file) {
    return false
  }

  const result = await readTranscriptFile(file)
  if (!result.ok) {
    onError(result.error)
    return false
  }

  onLoaded(result.text)
  return true
}
