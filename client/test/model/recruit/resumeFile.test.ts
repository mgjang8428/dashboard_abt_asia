import { describe, expect, it, vi } from 'vitest'
import { checkResumeFile, toBase64 } from '../../../src/model/recruit/resumeFile.ts'

describe('toBase64', () => {
  it('빈 파일은 빈 문자열이다', async () => {
    await expect(toBase64(new File([], 'empty.pdf'))).resolves.toBe('')
  })

  it('data URL 앞부분 없이 base64만 준다', async () => {
    await expect(toBase64(new File(['%PDF-1.7\n'], 'a.pdf'))).resolves.toBe('JVBERi0xLjcK')
  })

  it.each([1, 24575, 24576, 24577, 5 * 1024 * 1024 + 1])('%i바이트 파일을 그대로 바꾼다', async (size) => {
    const bytes = new Uint8Array(size).map((_, index) => index % 251)

    const base64 = await toBase64(new File([bytes], 'a.pdf'))

    expect(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))).toEqual(bytes)
  })
})

describe('checkResumeFile', () => {
  const LIMIT = 20 * 1024 * 1024

  /** 앞부분이 PDF 표시인 size바이트 파일. */
  function pdfOfSize(size: number) {
    const bytes = new Uint8Array(size)
    bytes.set(new TextEncoder().encode('%PDF-'))
    return new File([bytes], 'a.pdf')
  }

  it.each(['a.pdf', 'A.PDF', 'a.Pdf'])('%s는 보낼 수 있다', async (name) => {
    await expect(checkResumeFile(new File(['%PDF-1.7\n'], name))).resolves.toBeNull()
  })

  it.each([
    ['a.txt', '%PDF-1.7'],
    ['pdf', '%PDF-1.7'],
    ['a.pdf.exe', '%PDF-1.7'],
    ['a.pdf', 'hello'],
    ['a.pdf', ' %PDF-1.7'],
    ['a.pdf', '%PDF'],
    ['a.pdf', ''],
  ])('%s의 내용이 "%s"이면 PDF가 아니라고 알린다', async (name, content) => {
    await expect(checkResumeFile(new File([content], name))).resolves.toBe('PDF 파일만 읽을 수 있습니다')
  })

  it('20MB까지는 보낼 수 있다', async () => {
    await expect(checkResumeFile(pdfOfSize(LIMIT))).resolves.toBeNull()
  })

  it('20MB를 넘으면 알린다', async () => {
    await expect(checkResumeFile(pdfOfSize(LIMIT + 1))).resolves.toBe('20MB 이하의 파일만 읽을 수 있습니다')
  })

  it('파일 전체를 읽지 않는다', async () => {
    const file = pdfOfSize(100)
    const whole = [vi.spyOn(file, 'arrayBuffer'), vi.spyOn(file, 'text'), vi.spyOn(file, 'stream')]

    await checkResumeFile(file)

    for (const read of whole) expect(read).not.toHaveBeenCalled()
  })
})
