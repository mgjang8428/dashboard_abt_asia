import { DomainError } from '../../../common/errors.ts'
import type { ApiRequest } from '../../types.ts'

export interface CreateApplicantRequest {
    posting_id: string
    name: string
    applied_on: string
    email: string
    career_summary: string
    resume_link: string
    portfolio_link: string
    desired_salary: string
    memo: string
}

/** 값의 규칙은 엔티티가 확인하고, 여기서는 모두 문자열인지만 본다. 선택 항목은 빈 문자열로 받는다. */
export function parseCreateApplicantRequest({ data }: ApiRequest): CreateApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        posting_id: requireText(body.posting_id, 'posting_id'),
        name: requireText(body.name, 'name'),
        applied_on: requireText(body.applied_on, 'applied_on'),
        email: requireText(body.email, 'email'),
        career_summary: requireText(body.career_summary, 'career_summary'),
        resume_link: requireText(body.resume_link, 'resume_link'),
        portfolio_link: requireText(body.portfolio_link, 'portfolio_link'),
        desired_salary: requireText(body.desired_salary, 'desired_salary'),
        memo: requireText(body.memo, 'memo'),
    }
}

/** 문자열인지 확인한다. 빈 문자열은 허용한다. */
function requireText(value: unknown, name: string): string {
    if (typeof value !== 'string') {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
