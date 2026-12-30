import type { WidgetResult } from '../../domain/dashboard/dto/widgetDto.ts'

export interface WidgetResponse {
    widget_id: number
    title: string
    updated_at: string
}

export interface WidgetListResponse {
    widgets: WidgetResponse[]
}

export function toWidgetResponse({ widget_id, title, updated_at }: WidgetResult): WidgetResponse {
    return { widget_id, title, updated_at }
}

export function toWidgetListResponse(results: WidgetResult[]): WidgetListResponse {
    return { widgets: results.map(toWidgetResponse) }
}
