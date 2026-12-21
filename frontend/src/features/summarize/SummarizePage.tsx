import { useMutation } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'

import { summarize, type SummarizeResponse } from '../../api/summarize'
import { BackIcon } from './ComposerIcons'
import { SummarizeForm } from './SummarizeForm'
import { Logo } from './Logo'
import { ResultSkeleton } from './ResultSkeleton'
import { SummaryResult } from './SummaryResult'
import { Toast } from './Toast'

function getStatusMessage(
  isPending: boolean,
  showResult: boolean,
  errorMessage: string | undefined,
  toastVisible: boolean,
): string {
  if (isPending) {
    return 'Идёт обработка расшифровки.'
  }
  if (toastVisible && errorMessage) {
    return `Ошибка анализа: ${errorMessage}`
  }
  if (showResult) {
    return 'Готово. Ниже показаны краткое содержание и задачи.'
  }
  return ''
}

export function SummarizePage() {
  const [text, setText] = useState('')
  const [fileError, setFileError] = useState<string | null>(null)
  const [suppressedToastMessage, setSuppressedToastMessage] = useState<
    string | null
  >(null)
  const abortRef = useRef<AbortController | null>(null)
  const { mutate, data, error, isPending, isError, reset } = useMutation<
    SummarizeResponse,
    Error,
    string
  >({
    mutationFn: (input) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      return summarize(input, controller.signal)
    },
  })

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const showResult = Boolean(data) && !isPending && !isError
  const composerVisible = !isPending && !showResult
  const showBack = isPending || showResult
  const idleComposer = composerVisible && !showBack

  const toast =
    isError && error && !isPending && error.message !== suppressedToastMessage
      ? { title: 'Ошибка анализа', message: error.message }
      : null

  const dismissToast = useCallback(() => {
    if (error?.message) {
      setSuppressedToastMessage(error.message)
    }
  }, [error])

  useEffect(() => {
    if (!fileError) {
      return
    }

    const timer = window.setTimeout(() => {
      setFileError(null)
    }, 10_000)

    return () => window.clearTimeout(timer)
  }, [fileError])

  const handleSubmit = () => {
    setFileError(null)
    setSuppressedToastMessage(null)
    reset()
    mutate(text)
  }

  const handleBack = () => {
    abortRef.current?.abort()
    reset()
    setText('')
    setFileError(null)
  }

  const statusMessage = getStatusMessage(
    isPending,
    showResult,
    error?.message,
    Boolean(toast),
  )

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusMessage}
      </div>

      {toast ? (
        <Toast
          title={toast.title}
          message={toast.message}
          onDismiss={dismissToast}
        />
      ) : null}

      <div
        className={[
          'flex min-h-0 flex-1 flex-col gap-4',
          idleComposer ? 'justify-center' : 'justify-start',
        ].join(' ')}
      >
        <header
          className={['text-center', idleComposer ? 'mb-2' : 'pt-1 pb-1'].join(
            ' ',
          )}
        >
          <Logo className="mx-auto mb-4 text-ink" />
          <h1
            className={[
              'font-semibold tracking-tight text-ink',
              idleComposer
                ? 'text-[1.75rem] leading-tight sm:text-[2rem]'
                : 'text-xl leading-tight',
            ].join(' ')}
          >
            Итоги встречи
          </h1>
        </header>

        {showBack ? (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Назад"
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-surface text-ink transition-colors hover:bg-hover"
            >
              <BackIcon />
            </button>
          </div>
        ) : null}

        {isPending ? <ResultSkeleton /> : null}

        {showResult && data ? <SummaryResult data={data} /> : null}

        <div
          className={[
            'composer-shell',
            composerVisible ? '' : 'is-hidden',
          ].join(' ')}
          aria-hidden={!composerVisible}
        >
          <section aria-label="Ввод расшифровки">
            <SummarizeForm
              text={text}
              onTextChange={setText}
              onSubmit={handleSubmit}
              isPending={isPending}
              fileError={fileError}
              onFileLoaded={() => setFileError(null)}
              onFileError={setFileError}
            />
          </section>
        </div>
      </div>
    </>
  )
}
