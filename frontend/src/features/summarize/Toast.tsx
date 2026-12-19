import { useEffect } from 'react'

const AUTO_DISMISS_MS = 6000

type ToastProps = {
  title: string
  message: string
  onDismiss: () => void
}

export function Toast({ title, message, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [onDismiss])

  return (
    <div
      role="alert"
      className="toast-banner fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-xl border border-line bg-surface px-4 py-3 shadow-[var(--shadow-dialog)] sm:inset-x-auto sm:right-6 sm:left-auto"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-sm leading-snug text-ink-muted">
            {message}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-ink-subtle transition-colors hover:bg-hover-strong hover:text-ink"
          aria-label="Закрыть уведомление"
        >
          Закрыть
        </button>
      </div>
    </div>
  )
}
