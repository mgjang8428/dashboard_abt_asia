import { DomainError } from '../../../common/errors.ts'
import type {
    CandidatesResult,
    InterviewersResult,
    InviteConfirm,
    InviteResult,
} from '../../../domain/invitation/dto/invitationDto.ts'
import type { ApiRequest } from '../../types.ts'
import { toInvitationResponse, type InvitationResponse } from '../postingDto.ts'

const CONFIRMS: readonly InviteConfirm[] = ['REGISTER', 'ACTIVATE', 'ACTIVATE_ONLY']

export interface CreateInvitationRequest {
    posting_id: string
    email: string
    confirm?: InviteConfirm
    /** ACTIVATE, ACTIVATE_ONLY일 때만 있다. */
    account_id?: number
}

export interface InterviewersResponse {
    invitations: InvitationResponse[]
}

export interface CandidatesResponse {
    candidates: { name: string, email: string }[]
}

export type CreateInvitationResponse =
    | (InterviewersResponse & { result: 'INVITED' | 'ACTIVATED' | 'ALREADY_INVITED' })
    | { result: 'NOT_REGISTERED', is_company_email: boolean }
    | { result: 'BLOCKED' | 'BLOCKED_INVITED', account_id: number, name: string, email: string }

/** 초대하는 사람은 로그인한 계정에서 꺼내므로 받지 않는다. */
export function parseCreateInvitationRequest({ data }: ApiRequest): CreateInvitationRequest {
    const { posting_id, email, confirm, account_id } = (data ?? {}) as Record<string, unknown>
    if (typeof posting_id !== 'string' || posting_id === '') {
        throw new DomainError('posting_id이(가) 올바르지 않습니다')
    }
    if (typeof email !== 'string') {
        throw new DomainError('이메일 형식이 올바르지 않아요')
    }
    if (confirm === undefined) {
        return { posting_id, email }
    }
    if (!CONFIRMS.includes(confirm as InviteConfirm)) {
        throw new DomainError('confirm이(가) 올바르지 않습니다')
    }
    if (confirm === 'REGISTER') {
        return { posting_id, email, confirm }
    }
    return { posting_id, email, confirm: confirm as InviteConfirm, account_id: requireId(account_id, 'account_id') }
}

/** 취소할 초대 번호. params의 값은 문자열이다. */
export function parseDeleteInvitationRequest({ params }: ApiRequest): number {
    const value = params?.invitation_id
    return requireId(typeof value === 'string' && value !== '' ? Number(value) : undefined, 'invitation_id')
}

/** 결과마다 정해진 값만 보낸다. */
export function toCreateInvitationResponse(result: InviteResult): CreateInvitationResponse {
    switch (result.result) {
        case 'NOT_REGISTERED':
            return { result: result.result, is_company_email: result.is_company_email }
        case 'BLOCKED':
        case 'BLOCKED_INVITED':
            return { result: result.result, account_id: result.account_id, name: result.name, email: result.email }
        default:
            return { result: result.result, ...toInterviewersResponse(result) }
    }
}

export function toCandidatesResponse({ candidates }: CandidatesResult): CandidatesResponse {
    return { candidates: candidates.map(({ name, email }) => ({ name, email })) }
}

export function toInterviewersResponse({ invitations }: InterviewersResult): InterviewersResponse {
    return { invitations: invitations.map(toInvitationResponse) }
}

/** 1 이상의 정수인지 확인한다. */
function requireId(value: unknown, name: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
