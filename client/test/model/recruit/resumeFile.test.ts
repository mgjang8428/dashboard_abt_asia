import { describe, expect, it } from 'vitest'
import { toBase64 } from '../../../src/model/recruit/resumeFile.ts'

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
