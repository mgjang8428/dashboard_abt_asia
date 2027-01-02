import { api } from '../../api/api.ts'

/** 칸에서 고를 수 있는 지표. */
export interface MetricOption {
  metric_id: string
  name: string
}

/** 보여줄 순서대로 받는다. 관리자만 부를 수 있다. */
export async function getMetrics(): Promise<MetricOption[]> {
  return (await api.get<{ metrics: MetricOption[] }>('/admin/dashboard/metrics')).data.metrics
}
