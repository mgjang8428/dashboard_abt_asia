import type { ClipboardEvent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePostingEditor } from '../../../../../../../src/pages/recruit/posting/components/PostingDialog/hooks/usePostingEditor.ts'

const recruit = vi.hoisted(() => ({ state: {} as Record<string, unknown> }))
vi.mock('../../../../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))

/** 붙여넣기 한 번을 처리하고 preventDefault를 불렀는지 본다. */
function paste(data: Record<string, string>, savingBody = false) {
  recruit.state = { editDraft: '', savingBody, saveError: null }
  const execCommand = vi.fn(() => true)
  vi.stubGlobal('document', { execCommand })
  let editor!: ReturnType<typeof usePostingEditor>
  function Probe() {
    editor = usePostingEditor()
    return null
  }
  renderToStaticMarkup(<Probe />)
  const preventDefault = vi.fn()
  editor.paste({
    preventDefault,
    currentTarget: { focus: () => {} },
    clipboardData: { getData: (type: string) => data[type] ?? '', types: Object.keys(data), items: [{ kind: 'file', type: 'image/png' }] },
  } as unknown as ClipboardEvent<HTMLTextAreaElement>)
  return { preventDefault, execCommand }
}

describe('usePostingEditor의 붙여넣기', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('HTML 코드와 서식 없는 글은 막지 않는다', () => {
    for (const value of ['<p>a</p>', '글']) {
      const { preventDefault, execCommand } = paste({ 'text/plain': value })

      expect(preventDefault).not.toHaveBeenCalled()
      expect(execCommand).not.toHaveBeenCalled()
    }
  })

  it('VS Code에서 복사한 것은 막지 않는다', () => {
    const { preventDefault } = paste({ 'text/plain': 'color: red', 'text/html': '<div/>', 'vscode-editor-data': '{}' })

    expect(preventDefault).not.toHaveBeenCalled()
  })

  it('이미지 파일만 있으면 기본 동작을 막고 아무것도 넣지 않는다', () => {
    const { preventDefault, execCommand } = paste({})

    expect(preventDefault).toHaveBeenCalled()
    expect(execCommand).not.toHaveBeenCalled()
  })

  it('저장하는 동안에는 넣지 않는다', () => {
    const { preventDefault, execCommand } = paste({ 'text/plain': '글' }, true)

    expect(preventDefault).toHaveBeenCalled()
    expect(execCommand).not.toHaveBeenCalled()
  })
})
