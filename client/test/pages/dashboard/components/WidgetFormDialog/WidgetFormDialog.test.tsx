import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import WidgetFormDialog from '../../../../../src/pages/dashboard/components/WidgetFormDialog/WidgetFormDialog.tsx'
import { useWidgetForm } from '../../../../../src/pages/dashboard/components/WidgetFormDialog/hooks/useWidgetForm.ts'

vi.mock('../../../../../src/pages/dashboard/components/WidgetFormDialog/hooks/useWidgetForm.ts', () => ({
  MAX_TITLE_LENGTH: 50,
  useWidgetForm: vi.fn(),
}))

const render = (state: Partial<ReturnType<typeof useWidgetForm>> = {}) => {
  vi.mocked(useWidgetForm).mockReturnValue({
    title: '월별 인원',
    saving: false,
    error: null,
    canSave: true,
    isSaving: () => false,
    change: vi.fn(),
    submit: vi.fn(),
    ...state,
  })
  return renderToStaticMarkup(<WidgetFormDialog widget={null} onSave={vi.fn()} onClose={vi.fn()} />)
}
/** 취소, 저장 순서로 막혔는지. */
const disabledButtons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>/g)].map(([, attributes]) => attributes.includes('disabled=""'))

describe('WidgetFormDialog', () => {
  beforeEach(() => {
    vi.mocked(useWidgetForm).mockReset()
  })

  it('제목 입력은 50자까지만 받는다', () => {
    expect(render()).toContain('maxLength="50"')
  })

  it('저장할 수 없으면 저장을 막고, 저장 중에는 취소와 입력도 막는다', () => {
    expect(disabledButtons(render())).toEqual([false, false])
    expect(disabledButtons(render({ title: ' ', canSave: false }))).toEqual([false, true])

    const saving = render({ saving: true, canSave: false })
    expect(disabledButtons(saving)).toEqual([true, true])
    expect(saving).toMatch(/<input[^>]*disabled=""/)
  })

  it('실패한 이유를 보여주고 적은 내용을 그대로 둔다', () => {
    const html = render({ error: '실패 이유' })

    expect(html).toMatch(/role="alert"[^>]*>실패 이유/)
    expect(html).toContain('value="월별 인원"')
  })
})
