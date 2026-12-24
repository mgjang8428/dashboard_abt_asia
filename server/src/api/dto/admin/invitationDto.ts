import { DomainError } from '../../../common/errors.ts'
import type { CandidatesResult, InterviewersResult } from '../../../domain/invitation/dto/invitationDto.ts'
import type { ApiRequest } from '../../types.ts'
import { toInvitationResponse, type InvitationResponse } from '../postingDto.ts'

export interface CreateInvitationRequest {
    posting_id: string
    participant_id: number
}

export interface CandidatesResponse {
    candidates: { employee_id: number, name: string, team: string, part: string }[]
    recent_ids: number[]
}

export interface InterviewersResponse {
    interviewers: string[]
    invitations: InvitationResponse[]
}

/** 초대하는 사람은 로그인한 계정에서 꺼내므로 받지 않는다. */
export function parseCreateInvitationRequest({ data }: ApiRequest): CreateInvitationRequest {
    const { posting_id, participant_id } = (data ?? {}) as { posting_id?: unknown, participant_id?: unknown }
    if (typeof posting_id !== 'string' || posting_id === '') {
        throw new DomainError('posting_id이(가) 올바르지 않습니다')
    }
    return { posting_id, participant_id: requireId(participant_id, 'participant_id') }
}

/** 취소할 초대 번호. params의 값은 문자열이다. */
export function parseDeleteInvitationRequest({ params }: ApiRequest): number {
    const value = params?.invitation_id
    return requireId(typeof value === 'string' && value !== '' ? Number(value) : undefined, 'invitation_id')
}

/** 메일과 권한은 보내지 않는다. */
export function toCandidatesResponse({ candidates, recent_ids }: CandidatesResult): CandidatesResponse {
    return {
        candidates: candidates.map(({ employee_id, name, team, part }) => ({ employee_id, name, team, part })),
        recent_ids,
    }
}

export function toInterviewersResponse({ interviewers, invitations }: InterviewersResult): InterviewersResponse {
    return { interviewers, invitations: invitations.map(toInvitationResponse) }
}

/** 1 이상의 정수인지 확인한다. */
function requireId(value: unknown, name: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
