import { DomainError } from '../../../common/errors.ts'
import type { ResumeExtractResult } from '../../../domain/applicant/dto/applicantDto.ts'
import { APPLICANT_STAGES, type ApplicantStage } from '../../../domain/applicant/entity/applicant.ts'
import type { AiProvider } from '../../../domain/setting/entity/aiProvider.ts'
import type { ApiRequest } from '../../types.ts'
import { requireAiProvider } from './aiProviderDto.ts'

export interface CreateApplicantRequest {
    posting_id: string
    name: string
    applied_on: string
    email: string
    phone: string
    career_summary: string
    resume_link: string
    portfolio_link: string
    desired_salary: string
    memo: string
    skills: string[]
}

export interface RecommendApplicantRequest {
    applicant_id: number
    posting_id: string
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

export interface ExtractResumeRequest {
    /** PDF의 base64. */
    file: string
    /** 화면에 보인 AI. */
    provider: AiProvider
}

export interface ResumeExtractResponse {
    name: string | null
    email: string | null
    career_summary: string | null
    desired_salary: string | null
    invalid_fields: string[]
    /** 실제로 읽은 AI. */
    provider: AiProvider
}

const MAX_RESUME_BYTES = 20 * 1024 * 1024

/** "%PDF-"로 시작하는 파일의 base64 앞부분. */
const PDF_BASE64_PREFIX = /^JVBERi[0-3]/

/** 고칠 수 있는 정보. 메모는 따로 고친다. */
const UPDATE_FIELDS = [
    'name',
    'applied_on',
    'email',
    'phone',
    'career_summary',
    'resume_link',
    'portfolio_link',
    'desired_salary',
] as const

/** 고치는 값만 담는다. */
export interface UpdateApplicantRequest extends Partial<Record<typeof UPDATE_FIELDS[number], string>> {
    applicant_id: number
    updated_at: string
    skills?: string[]
}

export interface UpdateApplicantMemoRequest {
    applicant_id: number
    updated_at: string
    memo: string
}

/** 값의 규칙은 엔티티가 확인하고, 여기서는 형식만 본다. 선택 항목은 빈 문자열, 스킬이 없으면 빈 배열로 받는다. */
export function parseCreateApplicantRequest({ data }: ApiRequest): CreateApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        posting_id: requireText(body.posting_id, 'posting_id'),
        name: requireText(body.name, 'name'),
        applied_on: requireText(body.applied_on, 'applied_on'),
        email: requireText(body.email, 'email'),
        phone: requireText(body.phone, 'phone'),
        career_summary: requireText(body.career_summary, 'career_summary'),
        resume_link: requireText(body.resume_link, 'resume_link'),
        portfolio_link: requireText(body.portfolio_link, 'portfolio_link'),
        desired_salary: requireText(body.desired_salary, 'desired_salary'),
        memo: requireText(body.memo, 'memo'),
        skills: requireTexts(body.skills, 'skills'),
    }
}

export function parseRecommendApplicantRequest({ data }: ApiRequest): RecommendApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        applicant_id: requireId(body.applicant_id, 'applicant_id'),
        posting_id: requireText(body.posting_id, 'posting_id'),
    }
}

/** 파일은 디코드하지 않고 base64의 앞부분과 길이로 확인한다. */
export function parseExtractResumeRequest({ data }: ApiRequest): ExtractResumeRequest {
    const { file, provider } = (data ?? {}) as Record<string, unknown>
    if (typeof file !== 'string' || !PDF_BASE64_PREFIX.test(file)) {
        throw new DomainError('PDF 파일만 읽을 수 있습니다')
    }
    const padding = file.endsWith('==') ? 2 : file.endsWith('=') ? 1 : 0
    if (Math.floor(file.length * 3 / 4) - padding > MAX_RESUME_BYTES) {
        throw new DomainError('20MB 이하의 파일만 읽을 수 있습니다')
    }
    return { file, provider: requireAiProvider(provider) }
}

export function toResumeExtractResponse(result: ResumeExtractResult): ResumeExtractResponse {
    const { name, email, career_summary, desired_salary, invalid_fields, provider } = result
    return { name, email, career_summary, desired_salary, invalid_fields, provider }
}

export function parseMoveApplicantRequest({ data }: ApiRequest): MoveApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return {
        applicant_id: requireId(body.applicant_id, 'applicant_id'),
        updated_at: requireText(body.updated_at, 'updated_at'),
        stage: requireStage(body.stage),
    }
}

/** 보내지 않은 항목은 결과에도 없다. 보낸 항목은 문자열, 스킬은 문자열의 배열이어야 한다. */
export function parseUpdateApplicantRequest({ data }: ApiRequest): UpdateApplicantRequest {
    const body = (data ?? {}) as Record<string, unknown>
    const sent = UPDATE_FIELDS.filter((field) => body[field] !== undefined)
    return {
        applicant_id: requireId(body.applicant_id, 'applicant_id'),
        updated_at: requireText(body.updated_at, 'updated_at'),
        ...Object.fromEntries(sent.map((field) => [field, requireText(body[field], field)])),
        ...(body.skills !== undefined && { skills: requireTexts(body.skills, 'skills') }),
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

/** 문자열의 배열인지 확인한다. */
function requireTexts(value: unknown, name: string): string[] {
    if (!Array.isArray(value)) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value.map((item) => requireText(item, name))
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
