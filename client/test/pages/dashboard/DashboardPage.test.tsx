import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import DashboardPage from '../../../src/pages/dashboard/DashboardPage.tsx'
import { useDashboard } from '../../../src/pages/dashboard/hooks/useDashboard.ts'

vi.mock('../../../src/pages/dashboard/hooks/useDashboard.ts', () => ({ useDashboard: vi.fn() }))

const widgets = [
  { widget_id: 1, title: '월별 인원', updated_at: '2026-12-30T10:00:00+09:00', metric_id: null, metric: null },
  { widget_id: 2, title: '퇴사율', updated_at: '2026-12-30T10:00:00+09:00', metric_id: null, metric: null },
]

const render = (state: Partial<ReturnType<typeof useDashboard>> = {}) => {
  vi.mocked(useDashboard).mockReturnValue({
    loadState: 'ready',
    loadError: null,
    widgets,
    isAdmin: false,
    formTarget: null,
    deleteTarget: null,
    deleting: false,
    deleteError: null,
    retry: vi.fn(),
    openForm: vi.fn(),
    closeForm: vi.fn(),
    save: vi.fn(),
    askDelete: vi.fn(),
    cancelDelete: vi.fn(),
    confirmDelete: vi.fn(),
    ...state,
  })
  return renderToStaticMarkup(<DashboardPage />)
}
const buttons = (html: string) => [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)]
const labels = (html: string) => buttons(html).map(([, , label]) => label)

describe('DashboardPage', () => {
  it('받은 순서대로 칸의 제목과 지표를 고르라는 안내를 보여준다', () => {
    const html = render()

    expect([...html.matchAll(/<h4[^>]*>([^<]*)<\/h4>/g)].map(([, title]) => title)).toEqual(['월별 인원', '퇴사율'])
    expect(html.match(/지표를 골라 주세요/g)).toHaveLength(2)
    expect(html).not.toContain('아직 칸이 없습니다')
  })

  it('불러오는 중에는 칸과 안내, 버튼이 없다', () => {
    const html = render({ loadState: 'loading', widgets: [], isAdmin: true })

    expect(html).toContain('불러오는 중')
    expect(html).not.toContain('아직 칸이 없습니다')
    expect(html).not.toContain('<button')
  })

  it('불러오지 못하면 이유와 다시 시도 버튼을 보여준다', () => {
    const html = render({ loadState: 'error', loadError: '실패 이유', widgets: [] })

    expect(html).toMatch(/role="alert"[^>]*>실패 이유/)
    expect(html).toContain('다시 시도')
    expect(html).not.toContain('아직 칸이 없습니다')
  })

  it('칸이 없으면 관리자와 그 외에게 다른 안내를 보여준다', () => {
    expect(render({ widgets: [], isAdmin: true })).toContain('아직 칸이 없습니다. 칸 추가를 눌러 만들어 주세요')

    const html = render({ widgets: [] })
    expect(html).toContain('아직 칸이 없습니다')
    expect(html).not.toContain('칸 추가')
  })

  it('관리자에게만 칸 추가, 수정, 삭제 버튼이 나온다', () => {
    expect(labels(render({ isAdmin: true }))).toEqual(['칸 추가', '수정', '삭제', '수정', '삭제'])
    expect(labels(render({ isAdmin: true, widgets: [] }))).toEqual(['칸 추가'])
    expect(labels(render())).toEqual([])
    expect(labels(render({ widgets: [] }))).toEqual([])
    expect(labels(render({ isAdmin: true, loadState: 'error', loadError: '실패', widgets: [] }))).toEqual(['다시 시도'])
  })

  it('삭제를 보내는 동안 추가·수정·삭제 버튼을 모두 막는다', () => {
    const disabled = (html: string) => buttons(html).map(([, attributes]) => attributes.includes('disabled=""'))

    expect(disabled(render({ isAdmin: true, deleting: true }))).toEqual([true, true, true, true, true])
    expect(disabled(render({ isAdmin: true }))).toEqual([false, false, false, false, false])
  })

  it('삭제하지 못한 이유를 칸과 함께 보여준다', () => {
    const html = render({ isAdmin: true, deleteError: '칸이 없습니다' })

    expect(html).toMatch(/role="alert"[^>]*>칸이 없습니다/)
    expect(html).toContain('월별 인원')
  })

  it('삭제할지 묻는 창에 칸의 제목을 보여준다', () => {
    expect(render({ isAdmin: true })).not.toContain('<dialog')

    const html = render({ isAdmin: true, deleteTarget: widgets[0] })
    expect(html).toContain('칸 삭제')
    expect(html).toContain('&#x27;월별 인원&#x27; 칸을 삭제할까요? 화면에서 되돌릴 수 없습니다')
    expect(labels(html).slice(-2)).toEqual(['취소', '삭제'])
  })

  it('추가 창과 수정 창을 구분해 연다', () => {
    const adding = render({ isAdmin: true, formTarget: 'new' })
    expect(adding).toContain('<dialog aria-label="칸 추가"')
    expect(adding).toContain('value=""')

    const editing = render({ isAdmin: true, formTarget: widgets[1] })
    expect(editing).toContain('<dialog aria-label="칸 수정"')
    expect(editing).toContain('value="퇴사율"')
  })
})
