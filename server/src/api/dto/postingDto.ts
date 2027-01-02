import { DomainError } from '../../common/errors.ts'
import type { ApplicantResult, BoardResult, PostingSummaryResult, StageCountsResult } from '../../domain/applicant/dto/applicantDto.ts'
import type { PostingResult } from '../../domain/posting/dto/postingDto.ts'
import type { ApiRequest } from '../types.ts'

export interface PostingResponse {
    posting_id: string
    title: string
    /** 없으면 빈 문자열. */
    job: string
    status: string
    /** 웹 주소가 아니면 null. */
    link: string | null
}

export interface PostingListResponse {
    postings: (PostingResponse & {
        /** 이 사람이 보드를 볼 수 있는지. */
        can_view_applicants: boolean
        /** 보드를 볼 수 있는 공고에만 있다. */
        stage_counts?: StageCountsResult
        /** 보드를 볼 수 있는 공고에만 있다. */
        overdue_count?: number
    })[]
}

export interface ApplicantResponse {
    applicant_id: number
    name: string
    stage: ApplicantResult['stage']
    interview_round: number
    applied_on: string
    career_summary: string
    /** 빈 칸이면 빈 문자열, 웹 주소가 아니면 null. */
    portfolio_link: string | null
    /** 지원자를 볼 수 있으면 모두에게 있다. */
    skills: string[]
    /** 관리자에게만 있다. 재추천이 아니면 null. */
    source_applicant_id?: number | null
    /** 관리자에게만 있다. 적지 않았으면 빈 문자열. */
    phone?: string
    /** 관리자, C레벨에게만 있다. 빈 칸이면 빈 문자열, 웹 주소가 아니면 null. */
    resume_link?: string | null
    /** 초대받은 일반이 보는 입사 프로세스 단계에는 없다. 옮긴 시각을 읽을 수 없으면 null. */
    days_in_stage?: number | null
    /** 초대받은 일반이 보는 입사 프로세스 단계에는 없다. */
    is_overdue?: boolean
    /** 관리자, C레벨에게만 있다. */
    desired_salary?: string
    /** 관리자에게만 있다. */
    memo?: string
    /** 관리자에게만 있다. 비어 있으면 빈 문자열. */
    memo_updated_at?: string
    /** 관리자에게만 있다. */
    email?: string
    /** 관리자에게만 있다. */
    updated_at?: string
}

/** 초대 한 건. 취소할 때 invitation_id를 보낸다. 관리자에게만 보낸다. */
export interface InvitationResponse {
    invitation_id: number
    name: string
    email: string
}

export interface BoardResponse {
    posting: PostingResponse
    interviewer_count: number
    /** 관리자에게만 있다. */
    invitations?: InvitationResponse[]
    applicants: ApplicantResponse[]
    /** 관리자에게만 있다. */
    excluded_count?: number
}

/** 볼 수 있는 모든 공고의 보드. */
export interface BoardListResponse {
    boards: BoardResponse[]
}

/** 보드나 본문을 볼 공고의 공고_id. */
export function parsePostingIdRequest({ params }: ApiRequest): string {
    const posting_id: unknown = params?.posting_id
    if (typeof posting_id !== 'string' || posting_id === '') {
        throw new DomainError('posting_id이(가) 올바르지 않습니다')
    }
    return posting_id
}

export function toPostingListResponse(postings: PostingSummaryResult[]): PostingListResponse {
    return {
        postings: postings.map((posting) => ({
            ...toPostingResponse(posting),
            can_view_applicants: posting.can_view_applicants,
            ...(posting.stage_counts !== undefined && { stage_counts: posting.stage_counts }),
            ...(posting.overdue_count !== undefined && { overdue_count: posting.overdue_count }),
        })),
    }
}

/** service가 뺀 값은 응답에도 필드를 만들지 않는다. */
export function toBoardResponse({ posting, interviewer_count, invitations, applicants, excluded_count }: BoardResult): BoardResponse {
    return {
        posting: toPostingResponse(posting),
        interviewer_count,
        ...(invitations !== undefined && { invitations: invitations.map(toInvitationResponse) }),
        applicants: applicants.map(toApplicantResponse),
        ...(excluded_count !== undefined && { excluded_count }),
    }
}

export function toBoardListResponse(boards: BoardResult[]): BoardListResponse {
    return { boards: boards.map(toBoardResponse) }
}

export function toInvitationResponse({ invitation_id, name, email }: InvitationResponse): InvitationResponse {
    return { invitation_id, name, email }
}

function toPostingResponse({ posting_id, title, job, status, link }: PostingResult): PostingResponse {
    return { posting_id, title, job, status, link }
}

export function toApplicantResponse(applicant: ApplicantResult): ApplicantResponse {
    const { resume_link, days_in_stage, is_overdue, desired_salary, memo, memo_updated_at, email, updated_at } = applicant
    const { skills, source_applicant_id, phone } = applicant
    return {
        applicant_id: applicant.applicant_id,
        name: applicant.name,
        stage: applicant.stage,
        interview_round: applicant.interview_round,
        applied_on: applicant.applied_on,
        career_summary: applicant.career_summary,
        portfolio_link: applicant.portfolio_link,
        skills,
        ...(source_applicant_id !== undefined && { source_applicant_id }),
        ...(phone !== undefined && { phone }),
        ...(resume_link !== undefined && { resume_link }),
        ...(days_in_stage !== undefined && { days_in_stage }),
        ...(is_overdue !== undefined && { is_overdue }),
        ...(desired_salary !== undefined && { desired_salary }),
        ...(memo !== undefined && { memo }),
        ...(memo_updated_at !== undefined && { memo_updated_at }),
        ...(email !== undefined && { email }),
        ...(updated_at !== undefined && { updated_at }),
    }
}
