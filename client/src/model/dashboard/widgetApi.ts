import { api } from '../../api/api.ts'

/** 칸에 보여줄 지표의 숫자. */
export interface MetricData {
  name: string
  unit: string
  /** TOTAL은 큰 숫자 하나, BY_CATEGORY는 구분별 숫자와 합계. */
  display: 'TOTAL' | 'BY_CATEGORY'
  /** 예: '2026-11' */
  base_month: string
  /** 실제 계산이 아닌 예시 데이터. */
  is_sample: boolean
  total: number
  /** TOTAL이면 빈 배열. */
  rows: { category: string; value: number }[]
}

/** 대시보드의 칸 하나. */
export interface Widget {
  widget_id: number
  title: string
  updated_at: string
  /** 고르지 않았으면 null. */
  metric_id: string | null
  /** 지표를 고르지 않았거나 목록에서 뺀 지표면 null. */
  metric: MetricData | null
}

/** 추가한 순서대로 받는다. */
export async function getWidgets(): Promise<Widget[]> {
  return (await api.get<{ widgets: Widget[] }>('/dashboard/widgets')).data.widgets
}

/** 지표를 고르지 않으면 metricId는 null이다. */
export async function createWidget(title: string, metricId: string | null): Promise<Widget> {
  return (await api.post<Widget>('/admin/dashboard/widgets', { title, metric_id: metricId })).data
}

/** 화면이 받은 updated_at을 함께 보낸다. 그 사이에 다른 사람이 바꿨으면 거부된다. */
export async function updateWidget(
  { widget_id, updated_at }: Widget,
  title: string,
  metricId: string | null,
): Promise<Widget> {
  const data = { widget_id, updated_at, title, metric_id: metricId }
  return (await api.put<Widget>('/admin/dashboard/widgets', data)).data
}

export async function deleteWidget({ widget_id, updated_at }: Widget): Promise<void> {
  await api.delete<null>('/admin/dashboard/widgets', { widget_id: String(widget_id), updated_at })
}
