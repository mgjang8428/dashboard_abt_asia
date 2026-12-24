import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText, shareableLink } from '../../../src/recruit/model/copyText.ts'

/** 클립보드 API와 execCommand가 있는 브라우저를 흉내 낸다. */
function browser({ writeText, execCommand }: { writeText: () => Promise<void>; execCommand: () => boolean }) {
  const area = { value: '', style: {}, select: vi.fn(), remove: vi.fn() }
  const clipboard = { writeText: vi.fn(writeText) }
  const document = {
    activeElement: null,
    createElement: () => area,
    body: { appendChild: vi.fn() },
    execCommand: vi.fn(execCommand),
  }
  vi.stubGlobal('navigator', { clipboard })
  vi.stubGlobal('document', document)
  return { area, clipboard, document }
}

const blocked = () => Promise.reject(new Error('막힘'))

describe('copyText', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('클립보드 API로 복사한다', async () => {
    const { clipboard, document } = browser({ writeText: async () => {}, execCommand: () => true })

    await expect(copyText('https://example.com')).resolves.toBe(true)
    expect(clipboard.writeText).toHaveBeenCalledWith('https://example.com')
    expect(document.execCommand).not.toHaveBeenCalled()
  })

  it('클립보드 API가 막히면 글을 선택해 복사한다', async () => {
    const { area, document } = browser({ writeText: blocked, execCommand: () => true })

    await expect(copyText('https://example.com')).resolves.toBe(true)
    expect(area.value).toBe('https://example.com')
    expect(area.select).toHaveBeenCalled()
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(area.remove).toHaveBeenCalled()
  })

  it.each([
    ['false를 돌려주면', () => false],
    ['에러를 내면', (): boolean => { throw new Error('막힘') }],
  ])('두 번째 방법도 %s false이고 입력 칸을 지운다', async (_name, execCommand) => {
    const { area } = browser({ writeText: blocked, execCommand })

    await expect(copyText('https://example.com')).resolves.toBe(false)
    expect(area.remove).toHaveBeenCalled()
  })
})

describe('shareableLink', () => {
  it.each([
    ['https://example.com/a', 'https://example.com/a'],
    ['HTTP://example.com', 'HTTP://example.com'],
    ['javascript:alert(1)', null],
    ['example.com', null],
    ['', null],
    [null, null],
  ])('%s → %s', (link, expected) => {
    expect(shareableLink(link)).toBe(expected)
  })
})
