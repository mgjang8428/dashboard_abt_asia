import type { MetricDataResult } from '../../domain/dashboard/dto/metricDto.ts'
import type { WidgetResult } from '../../domain/dashboard/dto/widgetDto.ts'

export interface MetricDataResponse {
    name: string
    unit: string
    display: MetricDataResult['display']
    base_month: string
    is_sample: boolean
    total: number
    /** TOTAL이면 빈 배열. */
    rows: { category: string, value: number }[]
}

export interface WidgetResponse {
    widget_id: number
    title: string
    updated_at: string
    /** 고르지 않았으면 null. */
    metric_id: string | null
    /** 지표를 고르지 않았거나 목록에서 뺀 지표면 null. */
    metric: MetricDataResponse | null
}

export interface WidgetListResponse {
    widgets: WidgetResponse[]
}

export function toWidgetResponse({ widget_id, title, updated_at, metric_id, metric }: WidgetResult): WidgetResponse {
    return { widget_id, title, updated_at, metric_id, metric: metric && toMetricDataResponse(metric) }
}

export function toWidgetListResponse(results: WidgetResult[]): WidgetListResponse {
    return { widgets: results.map(toWidgetResponse) }
}

function toMetricDataResponse(
    { name, unit, display, base_month, is_sample, total, rows }: MetricDataResult,
): MetricDataResponse {
    return {
        name, unit, display, base_month, is_sample, total,
        rows: rows.map(({ category, value }) => ({ category, value })),
    }
}
