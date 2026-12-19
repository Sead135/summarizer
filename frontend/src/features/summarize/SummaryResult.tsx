import { useState } from 'react'

import type { SummarizeResponse } from '../../api/summarize'

import { CheckIcon, CopyIcon } from './ComposerIcons'
import { formatResultForCopy } from './formatResultCopy'

type SummaryResultProps = {
  data: SummarizeResponse
}

export function SummaryResult({ data }: SummaryResultProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const plain = formatResultForCopy(data)
    try {
      await navigator.clipboard.writeText(plain)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <article
      aria-labelledby="result-heading"
      className="rounded-2xl border border-line bg-surface px-4 py-5 sm:px-5 sm:py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <h2 id="result-heading" className="text-sm font-semibold text-ink">
          Результат анализа
        </h2>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-hover"
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? 'Скопировано' : 'Копировать'}
        </button>
      </div>

      <section aria-labelledby="summary-heading" className="mt-5">
        <h3 id="summary-heading" className="text-sm font-semibold text-ink">
          Краткое содержание
        </h3>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
          {data.summary}
        </p>
      </section>

      <section
        aria-labelledby="tasks-heading"
        className="mt-6 border-t border-line pt-6"
      >
        <h3 id="tasks-heading" className="text-sm font-semibold text-ink">
          Задачи
        </h3>
        {data.tasks.length === 0 ? (
          <p className="mt-2 text-[0.9375rem] text-ink-muted">
            На встрече не обсуждались задачи.
          </p>
        ) : (
          <ul className="mt-3 space-y-4">
            {data.tasks.map((task, index) => (
              <li key={`${task.title}-${index}`} className="text-[0.9375rem]">
                <p className="font-medium text-ink">{task.title}</p>
                {(task.assignee || task.deadline) && (
                  <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
                    {task.assignee ? (
                      <div className="flex gap-1.5">
                        <dt className="text-ink-subtle">Исполнитель:</dt>
                        <dd>{task.assignee}</dd>
                      </div>
                    ) : null}
                    {task.deadline ? (
                      <div className="flex gap-1.5">
                        <dt className="text-ink-subtle">Срок:</dt>
                        <dd>{task.deadline}</dd>
                      </div>
                    ) : null}
                  </dl>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  )
}
