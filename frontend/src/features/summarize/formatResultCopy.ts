import type { SummarizeResponse } from '../../api/summarize'

export function formatResultForCopy(data: SummarizeResponse): string {
  const lines: string[] = [
    'Краткое содержание',
    '',
    data.summary,
    '',
    'Задачи',
    '',
  ]

  if (data.tasks.length === 0) {
    lines.push('На встрече не обсуждались задачи.')
  } else {
    data.tasks.forEach((task, index) => {
      lines.push(`${index + 1}. ${task.title}`)
      if (task.assignee) {
        lines.push(`   Исполнитель: ${task.assignee}`)
      }
      if (task.deadline) {
        lines.push(`   Срок: ${task.deadline}`)
      }
      lines.push('')
    })
  }

  return lines.join('\n').trimEnd()
}
