import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type RefObject,
} from 'react'

import { ClearIcon } from './ComposerIcons'
import { applyTranscriptFile } from './transcriptFile'

type FileUploadDialogProps = {
  open: boolean
  onClose: () => void
  disabled?: boolean
  onFileLoaded: (text: string) => void
  onFileError: (message: string) => void
  fileError: string | null
  paperclipRef: RefObject<HTMLButtonElement | null>
  onOpenPicker: () => void
}

export function FileUploadDialog({
  open,
  onClose,
  disabled = false,
  onFileLoaded,
  onFileError,
  fileError,
  paperclipRef,
  onOpenPicker,
}: FileUploadDialogProps) {
  const titleId = useId()
  const hintId = useId()
  const errorId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const dropAreaRef = useRef<HTMLButtonElement>(null)
  const wasOpenRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)

  const processFile = async (file: File | undefined) => {
    if (disabled) {
      return
    }
    if (await applyTranscriptFile(file, onFileLoaded, onFileError)) {
      onClose()
    }
  }

  const onDrop = async (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (disabled) {
      return
    }
    await processFile(event.dataTransfer.files?.[0])
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }

    if (open) {
      wasOpenRef.current = true
      if (!dialog.open) {
        dialog.showModal()
      }
      dropAreaRef.current?.focus()
      return
    }

    if (dialog.open) {
      dialog.close()
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false
      paperclipRef.current?.focus()
    }
  }, [open, paperclipRef])

  return (
    <dialog
      ref={dialogRef}
      className="upload-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose()
        }
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-sm font-semibold text-ink">
          Загрузка файла
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-hover-strong hover:text-ink"
        >
          <ClearIcon className="h-4 w-4" />
        </button>
      </div>

      <button
        ref={dropAreaRef}
        type="button"
        disabled={disabled}
        className={[
          'mt-3 w-full rounded-xl border border-dashed p-6 text-left transition-[border-color,background-color] duration-200',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          isDragging ? 'dropzone-active' : 'border-line',
          disabled
            ? 'cursor-not-allowed opacity-60'
            : 'cursor-pointer hover:bg-hover',
        ].join(' ')}
        onClick={onOpenPicker}
        onDragEnter={(event) => {
          event.preventDefault()
          if (!disabled) {
            setIsDragging(true)
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          setIsDragging(false)
        }}
        onDrop={onDrop}
        aria-describedby={
          [hintId, fileError ? errorId : ''].filter(Boolean).join(' ') ||
          undefined
        }
      >
        <p className="text-sm font-medium text-ink">Перетащите файл сюда</p>
        <p id={hintId} className="mt-1 text-xs leading-relaxed text-ink-muted">
          или нажмите для выбора
          <br />
          .txt, .md, .vtt, .srt до 1 МБ
        </p>
      </button>

      {fileError ? (
        <p
          id={errorId}
          className="mt-2 text-sm font-medium text-danger"
          role="alert"
        >
          {fileError}
        </p>
      ) : null}
    </dialog>
  )
}
