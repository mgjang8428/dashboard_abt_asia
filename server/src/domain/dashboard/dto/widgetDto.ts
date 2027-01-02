import type { Widget } from '../entity/widget.ts'
import type { MetricDataResult } from './metricDto.ts'

export interface CreateWidgetCommand {
    title: string
    /** 고르지 않았으면 null. */
    metric_id: string | null
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface UpdateWidgetCommand {
    widget_id: number
    /** 화면이 받은 수정시각. 시트와 다르면 먼저 바뀐 것이다. */
    updated_at: string
    title: string
    /** 고르지 않았으면 null. */
    metric_id: string | null
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface DeleteWidgetCommand {
    widget_id: number
    /** 화면이 받은 수정시각. 시트와 다르면 먼저 바뀐 것이다. */
    updated_at: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface WidgetResult {
    widget_id: number
    title: string
    /** 시트의 수정시각. 먼저 바뀐 칸을 덮어쓰지 않는 데 쓴다. */
    updated_at: string
    /** 고르지 않았으면 null. */
    metric_id: string | null
    /** 지표를 고르지 않았거나 목록에서 뺀 지표면 null. */
    metric: MetricDataResult | null
}

export function toWidgetResult(widget: Widget, metric: MetricDataResult | null): WidgetResult {
    return {
        widget_id: widget.widget_id!,
        title: widget.title,
        updated_at: widget.updated_at,
        metric_id: widget.metric_id || null,
        metric,
    }
}
