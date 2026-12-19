import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'

import { applyTranscriptFile, MAX_TRANSCRIPT_LENGTH } from './transcriptFile'
import { FileUploadDialog } from './FileUploadDialog'
import { ClearIcon, PaperclipIcon, ProcessIcon } from './ComposerIcons'

const COMPOSER_TEXTAREA_MAX_HEIGHT_PX = 176
const COUNTER_VISIBLE_FROM = Math.ceil(MAX_TRANSCRIPT_LENGTH * 0.9)

type SummarizeFormProps = {
  text: string
  onTextChange: (value: string) => void
  onSubmit: () => void
  isPending: boolean
  fileError: string | null
  onFileLoaded: (text: string) => void
  onFileError: (message: string) => void
}

export function SummarizeForm({
  text,
  onTextChange,
  onSubmit,
  isPending,
  fileError,
  onFileLoaded,
  onFileError,
}: SummarizeFormProps) {
  const textareaId = useId()
  const hintId = useId()
  const counterId = useId()
  const fileErrorId = useId()
  const [emptyHint, setEmptyHint] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const paperclipRef = useRef<HTMLButtonElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const trimmedLength = text.trim().length
  const overLimit = trimmedLength > MAX_TRANSCRIPT_LENGTH
  const submitDisabled = isPending || overLimit
  const hasText = text.length > 0
  const showCounter = trimmedLength >= COUNTER_VISIBLE_FROM

  const syncTextareaHeight = useCallback(() => {
    const el = textareaRef.current
    if (!el) {
      return
    }
    el.style.height = '0px'
    const nextHeight = Math.min(
      el.scrollHeight,
      COMPOSER_TEXTAREA_MAX_HEIGHT_PX,
    )
    el.style.height = `${nextHeight}px`
    el.style.overflowY =
      el.scrollHeight > COMPOSER_TEXTAREA_MAX_HEIGHT_PX ? 'auto' : 'hidden'
  }, [])

  useLayoutEffect(() => {
    syncTextareaHeight()
  }, [text, syncTextareaHeight])

  useLayoutEffect(() => {
    window.addEventListener('resize', syncTextareaHeight)
    return () => window.removeEventListener('resize', syncTextareaHeight)
  }, [syncTextareaHeight])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (trimmedLength === 0) {
      setEmptyHint(true)
      return
    }
    setEmptyHint(false)
    onSubmit()
  }

  const handleTextChange = (value: string) => {
    if (emptyHint && value.trim().length > 0) {
      setEmptyHint(false)
    }
    onTextChange(value)
  }

  const handleClear = () => {
    handleTextChange('')
    textareaRef.current?.focus()
  }

  const handleFileLoaded = (loadedText: string) => {
    onTextChange(loadedText)
    setEmptyHint(false)
    onFileLoaded(loadedText)
  }

  const processFileFromInput = async () => {
    if (isPending) {
      return
    }

    const loaded = await applyTranscriptFile(
      inputRef.current?.files?.[0],
      handleFileLoaded,
      onFileError,
    )
    if (inputRef.current) {
      inputRef.current.value = ''
    }
    if (loaded) {
      setUploadOpen(false)
    }
  }

  const openPicker = () => {
    if (!isPending) {
      inputRef.current?.click()
    }
  }

  const describedBy = [
    showCounter ? counterId : '',
    emptyHint ? hintId : '',
    fileError && !uploadOpen ? fileErrorId : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <form onSubmit={handleSubmit} className="relative space-y-0" noValidate>
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.md,.vtt,.srt"
        className="sr-only"
        disabled={isPending}
        onChange={() => {
          void processFileFromInput()
        }}
        tabIndex={-1}
        aria-hidden="true"
      />

      <FileUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        disabled={isPending}
        onFileLoaded={handleFileLoaded}
        onFileError={onFileError}
        fileError={fileError}
        paperclipRef={paperclipRef}
        onOpenPicker={openPicker}
      />

      <div className="composer-surface flex items-end gap-2 p-2.5 sm:p-3">
        <div className="relative min-w-0 flex-1">
          <label htmlFor={textareaId} className="sr-only">
            Текст встречи
          </label>
          <textarea
            ref={textareaRef}
            id={textareaId}
            name="transcript"
            value={text}
            onChange={(event) => handleTextChange(event.target.value)}
            rows={1}
            className="composer-textarea block w-full resize-none rounded-2xl border-0 bg-transparent pl-3.5 pr-12 text-base leading-6 text-ink placeholder:text-ink-subtle focus:ring-0 focus:outline-none disabled:opacity-60"
            aria-describedby={describedBy || undefined}
            disabled={isPending}
            placeholder="Вставьте расшифровку созвона или встречи…"
          />

          <div className="pointer-events-none absolute inset-y-0 right-0 flex w-11 items-end justify-center">
            <div className="pointer-events-auto">
              {hasText ? (
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isPending}
                  aria-label="Очистить текст"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-transparent text-ink transition-colors hover:border-line hover:bg-hover disabled:opacity-60"
                >
                  <ClearIcon />
                </button>
              ) : (
                <button
                  ref={paperclipRef}
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  disabled={isPending}
                  aria-label="Загрузить файл"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-transparent text-ink transition-colors hover:border-line hover:bg-hover disabled:opacity-60"
                >
                  <PaperclipIcon />
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitDisabled}
          aria-label="Обработать"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-on-primary transition-colors duration-200 hover:bg-primary-hover disabled:bg-ink-subtle/50"
        >
          <ProcessIcon />
        </button>
      </div>

      {showCounter || emptyHint ? (
        <div className="mt-3 flex flex-col items-center gap-1 px-1 text-center">
          {showCounter ? (
            <p
              id={counterId}
              className={[
                'text-xs tabular-nums',
                overLimit ? 'font-semibold text-danger' : 'text-ink-subtle',
              ].join(' ')}
              aria-live="polite"
            >
              {trimmedLength.toLocaleString('ru-RU')} /{' '}
              {MAX_TRANSCRIPT_LENGTH.toLocaleString('ru-RU')}
            </p>
          ) : null}
          {emptyHint ? (
            <p
              id={hintId}
              className="text-xs font-medium text-warn"
              role="status"
            >
              Введите текст встречи.
            </p>
          ) : null}
        </div>
      ) : null}

      {fileError && !uploadOpen ? (
        <p
          id={fileErrorId}
          className="mt-3 px-1 text-center text-sm font-medium text-danger"
          role="alert"
        >
          {fileError}
        </p>
      ) : null}
    </form>
  )
}
