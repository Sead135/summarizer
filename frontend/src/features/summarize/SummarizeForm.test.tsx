import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import {
  FILE_SIZE_ERROR_MESSAGE,
  FILE_TYPE_ERROR_MESSAGE,
} from './transcriptFile'
import { SummarizeForm } from './SummarizeForm'

async function uploadFile(input: HTMLInputElement, file: File) {
  fireEvent.change(input, { target: { files: [file] } })
}

function renderForm(
  overrides: Partial<Parameters<typeof SummarizeForm>[0]> = {},
) {
  const onSubmit = vi.fn()
  const onTextChange = vi.fn()
  const onFileLoaded = vi.fn()
  const onFileError = vi.fn()

  const props = {
    text: '',
    onTextChange,
    onSubmit,
    isPending: false,
    fileError: null,
    onFileLoaded,
    onFileError,
    ...overrides,
  }

  render(<SummarizeForm {...props} />)
  return { onSubmit, onTextChange, onFileLoaded, onFileError }
}

describe('SummarizeForm', () => {
  it('shows empty hint and does not submit on whitespace-only input', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm({ text: '   \n\t  ' })

    await user.click(screen.getByRole('button', { name: 'Обработать' }))

    expect(screen.getByText('Введите текст встречи.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('disables submit when trimmed text is over the limit', () => {
    renderForm({ text: 'a'.repeat(50_001) })

    expect(screen.getByRole('button', { name: 'Обработать' })).toBeDisabled()
  })

  it('hides the character counter until 90% of the limit', () => {
    renderForm({ text: 'a'.repeat(44_999) })

    expect(screen.queryByText(/\/ 50 000/)).not.toBeInTheDocument()
  })

  it('shows the character counter from 90% of the limit', () => {
    renderForm({ text: 'a'.repeat(45_000) })

    expect(screen.getByText('45 000 / 50 000')).toBeInTheDocument()
  })

  it('loads .vtt file without timestamps into the field', async () => {
    const vtt = `WEBVTT

00:00:01.000 --> 00:00:04.000
Первая реплика.
`
    const { onTextChange, onFileLoaded } = renderForm()

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement
    await uploadFile(input, new File([vtt], 'meet.vtt', { type: 'text/vtt' }))

    await waitFor(() => {
      expect(onTextChange).toHaveBeenCalledWith('Первая реплика.')
    })
    expect(onFileLoaded).toHaveBeenCalled()
  })

  it('shows file error for unsupported type and keeps existing text', async () => {
    const { onTextChange, onFileError } = renderForm({
      text: 'сохранённый текст',
      fileError: null,
    })

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement
    await uploadFile(
      input,
      new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' }),
    )

    await waitFor(() => {
      expect(onFileError).toHaveBeenCalledWith(FILE_TYPE_ERROR_MESSAGE)
    })
    expect(onTextChange).not.toHaveBeenCalled()
  })

  it('shows file error for oversized file and keeps existing text', async () => {
    const { onTextChange, onFileError } = renderForm({ text: 'исходный текст' })

    const big = new Uint8Array(1024 * 1024 + 1)
    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement
    await uploadFile(input, new File([big], 'huge.txt', { type: 'text/plain' }))

    await waitFor(() => {
      expect(onFileError).toHaveBeenCalledWith(FILE_SIZE_ERROR_MESSAGE)
    })
    expect(onTextChange).not.toHaveBeenCalled()
  })

  it('renders file error from props near the upload area', () => {
    renderForm({ fileError: FILE_TYPE_ERROR_MESSAGE })

    expect(screen.getByRole('alert')).toHaveTextContent(FILE_TYPE_ERROR_MESSAGE)
  })

  it('opens file upload dialog when paperclip is clicked', async () => {
    const user = userEvent.setup()
    renderForm()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Загрузить файл' }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Загрузка файла' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Закрыть' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows clear button instead of paperclip when text is present', () => {
    renderForm({ text: 'фрагмент' })

    expect(
      screen.queryByRole('button', { name: 'Загрузить файл' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Очистить текст' }),
    ).toBeInTheDocument()
  })

  it('reveals clear and hides paperclip while typing', async () => {
    const user = userEvent.setup()

    function TypingHarness() {
      const [text, setText] = useState('')
      return (
        <SummarizeForm
          text={text}
          onTextChange={setText}
          onSubmit={vi.fn()}
          isPending={false}
          fileError={null}
          onFileLoaded={vi.fn()}
          onFileError={vi.fn()}
        />
      )
    }

    render(<TypingHarness />)

    expect(
      screen.getByRole('button', { name: 'Загрузить файл' }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Текст встречи'), 'а')

    expect(
      screen.queryByRole('button', { name: 'Загрузить файл' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Очистить текст' }),
    ).toBeInTheDocument()
  })

  it('clears all text when clear is clicked', async () => {
    const user = userEvent.setup()
    const onTextChange = vi.fn()

    function ClearHarness() {
      const [text, setText] = useState('удалить это')
      return (
        <SummarizeForm
          text={text}
          onTextChange={(value) => {
            onTextChange(value)
            setText(value)
          }}
          onSubmit={vi.fn()}
          isPending={false}
          fileError={null}
          onFileLoaded={vi.fn()}
          onFileError={vi.fn()}
        />
      )
    }

    render(<ClearHarness />)

    await user.click(screen.getByRole('button', { name: 'Очистить текст' }))

    expect(onTextChange).toHaveBeenCalledWith('')
    expect(
      screen.getByRole('button', { name: 'Загрузить файл' }),
    ).toBeInTheDocument()
  })
})
