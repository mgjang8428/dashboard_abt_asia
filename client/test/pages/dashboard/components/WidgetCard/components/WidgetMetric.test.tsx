import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { MetricData } from '../../../../../../src/model/dashboard/widgetApi.ts'
import WidgetMetric from '../../../../../../src/pages/dashboard/components/WidgetCard/components/WidgetMetric.tsx'

const total: MetricData = {
  name: '총 인원',
  unit: '명',
  display: 'TOTAL',
  base_month: '2026-11',
  is_sample: true,
  total: 100,
  rows: [],
}
// 합계는 더하지 않고 server가 준 값을 쓰는지 보려고 rows의 합과 다르게 준다
const byCategory: MetricData = {
  ...total,
  name: '입사',
  display: 'BY_CATEGORY',
  total: 1234,
  rows: [
    { category: '에이비티아시아', value: 3 },
    { category: '코스토리 서울지점', value: 0 },
  ],
}

const render = (metric: MetricData | null, metric_id: string | null = 'any') =>
  renderToStaticMarkup(
    <WidgetMetric widget={{ widget_id: 1, title: '칸', updated_at: '2026-12-30T10:00:00+09:00', metric_id, metric }} />,
  )
/** 태그를 지우고 화면에 보이는 글만 조각별로 남긴다. */
const texts = (html: string) => html.replaceAll('<!-- -->', '').split(/<[^>]*>/).filter(Boolean)

describe('WidgetMetric', () => {
  it('TOTAL은 지표 이름, 큰 숫자 하나, 기준월과 예시 표시를 보여준다', () => {
    const html = render(total)

    expect(texts(html)).toEqual(['총 인원', '100명', '2026년 11월 기준 · 예시 데이터'])
    expect(html).toMatch(/text-4xl[^>]*>100명</)
    expect(html).not.toContain('<table')
  })

  it('BY_CATEGORY는 구분별 숫자 전체와 server가 준 합계를 짝지어 보여준다', () => {
    const html = render(byCategory)
    const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map(([, row]) => texts(row))

    expect(rows).toEqual([
      ['에이비티아시아', '3명'],
      ['코스토리 서울지점', '0명'],
      ['합계', '1,234명'],
    ])
    expect(html.match(/<th scope="row"/g)).toHaveLength(3)
    expect(texts(html)[0]).toBe('입사')
    expect(texts(html).at(-1)).toBe('2026년 11월 기준 · 예시 데이터')
  })

  it('모르는 이름의 지표도 모양대로 그린다', () => {
    const unknown = { name: '새로 생긴 지표', unit: '건' }

    expect(texts(render({ ...total, ...unknown }))).toContain('100건')
    expect(texts(render({ ...byCategory, ...unknown }))).toEqual(
      expect.arrayContaining(['새로 생긴 지표', '3건', '1,234건']),
    )
  })

  it('예시가 아니면 예시 데이터를 보여주지 않는다', () => {
    for (const metric of [total, byCategory]) {
      const html = render({ ...metric, is_sample: false })

      expect(texts(html).at(-1)).toBe('2026년 11월 기준')
      expect(html).not.toContain('예시 데이터')
    }
  })

  it('고르지 않은 칸과 목록에서 뺀 지표의 칸에 다른 안내를 보여준다', () => {
    expect(texts(render(null, null))).toEqual(['지표를 골라 주세요'])
    expect(texts(render(null, 'removed'))).toEqual(['더 이상 제공하지 않는 지표입니다. 다른 지표를 골라 주세요'])
  })
})
