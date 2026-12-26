import { DomainError } from '../../../common/errors.ts'
import { APPLICANT_STAGES, type ApplicantStage } from '../../../domain/applicant/entity/applicant.ts'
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

export interface DeleteApplicantRequest {
    applicant_id: number
    updated_at: string
}

export interface MoveApplicantRequest {
    applicant_id: number
    updated_at: string
    stage: ApplicantStage
}

/** 고칠 수 있는 정보. 메모는 따로 고친다. */
const UPDATE_FIELDS = [
    'name',
    'applied_on',
    'email',
    'career_summary',
    'resume_link',
    'portfolio_link',
    'desired_salary',
] as const

/** 고치는 값만 담는다. */
export interface UpdateApplicantRequest extends Partial<Record<typeof UPDATE_FIELDS[number], string>> {
    applicant_id: number
    updated_at: string
}

export interface UpdateApplicantMemoRequest {
    applicant_id: number
    updated_at: string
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

export function parseMoveApplicantRequest({ data }: ApiRequest): MoveApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        applicant_id: requireId(body.applicant_id, 'applicant_id'),
        updated_at: requireText(body.updated_at, 'updated_at'),
        stage: requireStage(body.stage),
    }
}

/** 보내지 않은 항목은 결과에도 없다. 보낸 항목은 문자열이어야 한다. */
export function parseUpdateApplicantRequest({ data }: ApiRequest): UpdateApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    const sent = UPDATE_FIELDS.filter((field) => body[field] !== undefined)
    return {
        applicant_id: requireId(body.applicant_id, 'applicant_id'),
        updated_at: requireText(body.updated_at, 'updated_at'),
        ...Object.fromEntries(sent.map((field) => [field, requireText(body[field], field)])),
    }
}

export function parseUpdateApplicantMemoRequest({ data }: ApiRequest): UpdateApplicantMemoRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        applicant_id: requireId(body.applicant_id, 'applicant_id'),
        updated_at: requireText(body.updated_at, 'updated_at'),
        memo: requireText(body.memo, 'memo'),
    }
}

/** params의 값은 문자열이다. */
export function parseDeleteApplicantRequest({ params }: ApiRequest): DeleteApplicantRequest {
    const id = params?.applicant_id
    return {
        applicant_id: requireId(typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null, 'applicant_id'),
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

/** 1 이상의 정수인지 확인한다. */
function requireId(value: unknown, name: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}

function requireStage(value: unknown): ApplicantStage {
    const stage = APPLICANT_STAGES.find((candidate) => candidate === value)
    if (!stage) {
        throw new DomainError('stage이(가) 올바르지 않습니다')
    }
    return stage
}
