import type { Metric, MetricDisplay } from '../entity/metric.ts'
import type { MetricValue } from '../entity/metricValue.ts'

export interface MetricResult {
    metric_id: string
    name: string
}

export interface MetricDataRowResult {
    category: string
    value: number
}

export interface MetricDataResult {
    name: string
    unit: string
    display: MetricDisplay
    base_month: string
    is_sample: boolean
    total: number
    /** TOTAL이면 빈 배열. */
    rows: MetricDataRowResult[]
}

export function toMetricResult({ metric_id, name }: Metric): MetricResult {
    return { metric_id, name }
}

/** values는 이 지표가 쓰는 행들이다. 합계는 여기서 모두 더해 구한다. */
export function toMetricDataResult(
    { name, unit, display }: Metric,
    values: MetricValue[],
    is_sample: boolean,
): MetricDataResult {
    return {
        name,
        unit,
        display,
        base_month: values[0]?.base_month ?? '',
        is_sample,
        total: values.reduce((sum, { value }) => sum + value, 0),
        rows: display === 'TOTAL' ? [] : values.map(({ category, value }) => ({ category, value })),
    }
}
