import { describe, expect, it } from 'vitest'

import {
  cleanVttOrSrt,
  FILE_SIZE_ERROR_MESSAGE,
  FILE_TYPE_ERROR_MESSAGE,
  readTranscriptFile,
  validateTranscriptFile,
} from './transcriptFile'

describe('transcriptFile', () => {
  it('cleans VTT cues and timestamps', () => {
    const raw = `WEBVTT

00:00:01.000 --> 00:00:04.000
Первая реплика.

2
00:00:05.000 --> 00:00:08.000
Вторая реплика.
`
    expect(cleanVttOrSrt(raw)).toBe('Первая реплика.\nВторая реплика.')
  })

  it('rejects unsupported file types', () => {
    const file = new File(['x'], 'notes.pdf', { type: 'application/pdf' })
    expect(validateTranscriptFile(file)).toBe(FILE_TYPE_ERROR_MESSAGE)
  })

  it('rejects files over 1 MB', () => {
    const big = new Uint8Array(1024 * 1024 + 1)
    const file = new File([big], 'big.txt', { type: 'text/plain' })
    expect(validateTranscriptFile(file)).toBe(FILE_SIZE_ERROR_MESSAGE)
  })

  it('reads .txt without transformation', async () => {
    const file = new File(['plain text'], 'a.txt', { type: 'text/plain' })
    await expect(readTranscriptFile(file)).resolves.toEqual({
      ok: true,
      text: 'plain text',
    })
  })
})
