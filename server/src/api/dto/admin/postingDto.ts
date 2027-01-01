import { DomainError } from '../../../common/errors.ts'
import type { ApiRequest } from '../../types.ts'

export interface UpdatePostingBodyRequest {
    posting_id: string
    body_html: string
    original_body_html: string
}

/** 본문은 비어 있어도 되지만 세 값 모두 문자열이어야 한다. */
export function parseUpdatePostingBodyRequest({ data }: ApiRequest): UpdatePostingBodyRequest {
    const body = (data ?? {}) as Record<string, unknown>
    const posting_id = requireText(body.posting_id, 'posting_id')
    if (posting_id === '') {
        throw new DomainError('posting_id이(가) 올바르지 않습니다')
    }
    return {
        posting_id,
        body_html: requireText(body.body_html, 'body_html'),
        original_body_html: requireText(body.original_body_html, 'original_body_html'),
    }
}

function requireText(value: unknown, name: string): string {
    if (typeof value !== 'string') {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
