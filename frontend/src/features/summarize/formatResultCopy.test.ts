import { describe, expect, it } from 'vitest'

import { formatResultForCopy } from './formatResultCopy'

describe('formatResultForCopy', () => {
  it('formats summary, tasks, and empty tasks message in Russian', () => {
    const withTasks = formatResultForCopy({
      summary: 'Итог встречи.',
      tasks: [
        { title: 'Сделать отчёт', assignee: 'Иван', deadline: 'пятница' },
      ],
      cached: false,
    })

    expect(withTasks).toContain('Краткое содержание')
    expect(withTasks).toContain('Итог встречи.')
    expect(withTasks).toContain('1. Сделать отчёт')
    expect(withTasks).toContain('Исполнитель: Иван')
    expect(withTasks).toContain('Срок: пятница')

    const emptyTasks = formatResultForCopy({
      summary: 'Без задач.',
      tasks: [],
      cached: true,
    })

    expect(emptyTasks).toContain('На встрече не обсуждались задачи.')
  })
})
