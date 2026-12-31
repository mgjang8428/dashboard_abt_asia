import { afterEach, describe, expect, it, vi } from 'vitest'
import { insertText } from '../../../../../../../src/pages/recruit/posting/components/PostingDialog/hooks/insertText.ts'

function setup(succeeds: boolean, text = '<p/>') {
  const execCommand = vi.fn(() => succeeds)
  vi.stubGlobal('document', { execCommand })
  const area = { value: '결과', selectionStart: 1, selectionEnd: 2, focus: vi.fn(), setRangeText: vi.fn() }
  const change = vi.fn()
  insertText(area as unknown as HTMLTextAreaElement, text, change)
  return { execCommand, area, change }
}

describe('insertText', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('Ctrl+Z가 되게 execCommand로 넣는다', () => {
    const { execCommand, area, change } = setup(true)

    expect(execCommand).toHaveBeenCalledWith('insertText', false, '<p/>')
    expect(area.setRangeText).not.toHaveBeenCalled()
    expect(change).not.toHaveBeenCalled()
  })

  it('실패하면 선택한 자리에 넣고 상태를 맞춘다', () => {
    const { area, change } = setup(false)

    expect(area.setRangeText).toHaveBeenCalledWith('<p/>', 1, 2, 'end')
    expect(change).toHaveBeenCalledWith('결과')
  })

  it('300줄까지만 execCommand를 쓰고, 더 길면 멈추지 않게 바로 넣는다', () => {
    expect(setup(true, Array(300).fill('a').join('\n')).execCommand).toHaveBeenCalled()

    const { execCommand, area, change } = setup(true, Array(301).fill('a').join('\n'))
    expect(execCommand).not.toHaveBeenCalled()
    expect(area.setRangeText).toHaveBeenCalled()
    expect(change).toHaveBeenCalledWith('결과')
  })
})
