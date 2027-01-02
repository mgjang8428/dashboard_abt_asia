import { DomainError } from '../../../common/errors.ts'
import type { ApiRequest } from '../../types.ts'

export interface CreateWidgetRequest {
    title: string
    /** 고르지 않았으면 null. */
    metric_id: string | null
}

export interface UpdateWidgetRequest {
    widget_id: number
    updated_at: string
    title: string
    /** 고르지 않았으면 null. */
    metric_id: string | null
}

export interface DeleteWidgetRequest {
    widget_id: number
    updated_at: string
}

/** 제목의 규칙은 엔티티가, 있는 지표인지는 service가 확인한다. 여기서는 형식만 본다. */
export function parseCreateWidgetRequest({ data }: ApiRequest): CreateWidgetRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return { title: requireText(body.title, 'title'), metric_id: requireMetricId(body.metric_id) }
}

export function parseUpdateWidgetRequest({ data }: ApiRequest): UpdateWidgetRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        widget_id: requireId(body.widget_id, 'widget_id'),
        updated_at: requireText(body.updated_at, 'updated_at'),
        title: requireText(body.title, 'title'),
        metric_id: requireMetricId(body.metric_id),
    }
}

/** params의 값은 문자열이다. */
export function parseDeleteWidgetRequest({ params }: ApiRequest): DeleteWidgetRequest {
    const id = params?.widget_id
    return {
        widget_id: requireId(typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null, 'widget_id'),
        updated_at: requireText(params?.updated_at, 'updated_at'),
    }
}

/** 문자열인지 확인한다. 빈 문자열은 허용한다. */
function requireText(value: unknown, name: string): string {
    if (typeof value !== 'string') {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}

/** 문자열이나 null인지 확인한다. 빠뜨리면 에러를 내서, 저장된 지표가 모르게 지워지지 않게 한다. */
function requireMetricId(value: unknown): string | null {
    return value === null ? null : requireText(value, 'metric_id')
}

/** 1 이상의 정수인지 확인한다. */
function requireId(value: unknown, name: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
