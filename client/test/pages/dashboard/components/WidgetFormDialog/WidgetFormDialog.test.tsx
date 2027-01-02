import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import WidgetFormDialog from '../../../../../src/pages/dashboard/components/WidgetFormDialog/WidgetFormDialog.tsx'
import { useWidgetForm } from '../../../../../src/pages/dashboard/components/WidgetFormDialog/hooks/useWidgetForm.ts'

vi.mock('../../../../../src/pages/dashboard/components/WidgetFormDialog/hooks/useWidgetForm.ts', () => ({
  MAX_TITLE_LENGTH: 50,
  useWidgetForm: vi.fn(),
}))

const metrics = [
  { metric_id: 'headcount_total', name: '총 인원' },
  { metric_id: 'hires', name: '입사' },
]

const render = (state: Partial<ReturnType<typeof useWidgetForm>> = {}) => {
  vi.mocked(useWidgetForm).mockReturnValue({
    title: '월별 인원',
    metricId: null,
    metrics,
    metricsError: null,
    removedMetricId: null,
    saving: false,
    error: null,
    canSave: true,
    isSaving: () => false,
    change: vi.fn(),
    changeMetric: vi.fn(),
    retryMetrics: vi.fn(),
    submit: vi.fn(),
    ...state,
  })
  return renderToStaticMarkup(<WidgetFormDialog widget={null} onSave={vi.fn()} onClose={vi.fn()} />)
}
/** 선택 칸의 항목 이름. */
const options = (html: string) => [...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map(([, name]) => name)
/** 골라져 있는 항목 이름. */
const selected = (html: string) => html.match(/<option[^>]*selected=""[^>]*>([^<]*)</)?.[1]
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

  it('"고르지 않음" 다음에 받은 순서대로 지표를 보여주고, 지금 지표를 골라 둔다', () => {
    const adding = render()
    expect(options(adding)).toEqual(['고르지 않음', '총 인원', '입사'])
    expect(selected(adding)).toBe('고르지 않음')

    expect(selected(render({ metricId: 'hires' }))).toBe('입사')
  })

  it('목록에서 뺀 지표면 그 항목을 더해 골라 둔다', () => {
    const html = render({ metricId: 'removed_metric', removedMetricId: 'removed_metric' })

    expect(options(html)).toEqual(['고르지 않음', '총 인원', '입사', '더 이상 제공하지 않는 지표'])
    expect(selected(html)).toBe('더 이상 제공하지 않는 지표')
  })

  it('수정 창에는 칸의 제목과 지표를 넘긴다', () => {
    render()
    expect(useWidgetForm).toHaveBeenLastCalledWith('', null, expect.any(Function))

    const widget = { widget_id: 1, title: '입사', updated_at: '', metric_id: 'hires', metric: null }
    renderToStaticMarkup(<WidgetFormDialog widget={widget} onSave={vi.fn()} onClose={vi.fn()} />)
    expect(useWidgetForm).toHaveBeenLastCalledWith('입사', 'hires', expect.any(Function))
  })

  it('지표를 불러오는 중에는 안내를 보여주고 저장을 막는다', () => {
    const html = render({ metrics: null, canSave: false })

    expect(html).toContain('지표를 불러오는 중')
    expect(html).not.toContain('<select')
    expect(disabledButtons(html)).toEqual([false, true])
    expect(html).not.toMatch(/<input[^>]*disabled=""/)
  })

  it('지표를 불러오지 못하면 이유와 다시 시도 버튼을 보여준다', () => {
    const html = render({ metrics: null, metricsError: '실패 이유', canSave: false })

    expect(html).toMatch(/role="alert"[^>]*>실패 이유/)
    expect(html).toMatch(/<button type="button">다시 시도<\/button>/)
    expect(html).not.toContain('지표를 불러오는 중')
    // 다시 시도, 취소, 저장 순서
    expect(disabledButtons(html)).toEqual([false, false, true])
  })

  it('저장 중에는 지표 선택도 막는다', () => {
    expect(render()).not.toMatch(/<select[^>]*disabled=""/)
    expect(render({ saving: true, canSave: false })).toMatch(/<select[^>]*disabled=""/)
  })
})
