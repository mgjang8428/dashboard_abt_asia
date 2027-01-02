import type { MetricResult } from '../../../domain/dashboard/dto/metricDto.ts'

export interface MetricListResponse {
    metrics: { metric_id: string, name: string }[]
}

export function toMetricListResponse(results: MetricResult[]): MetricListResponse {
    return { metrics: results.map(({ metric_id, name }) => ({ metric_id, name })) }
}
