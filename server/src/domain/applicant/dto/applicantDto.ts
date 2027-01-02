import type { InterviewerResult, ViewScope } from '../../invitation/dto/invitationDto.ts'
import type { PostingResult } from '../../posting/dto/postingDto.ts'
import type { AiProvider } from '../../setting/entity/aiProvider.ts'
import type { Applicant, ApplicantChanges, ApplicantProfile, ApplicantStage, BoardStage } from '../entity/applicant.ts'

/** 보드를 보는 사람. */
export interface FindBoardsQuery {
    is_admin: boolean
    role_id: number
    employee_id: number
}

/** 보드를 보는 사람과 공고. */
export interface FindBoardQuery extends FindBoardsQuery {
    posting_id: string
}

export interface CreateApplicantCommand extends ApplicantProfile {
    posting_id: string
    skills: string[]
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface RecommendApplicantCommand {
    /** 고른 불합격 지원자. */
    applicant_id: number
    /** 추가할 공고. */
    posting_id: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface MoveApplicantCommand {
    applicant_id: number
    /** 화면이 받은 수정시각. 시트와 다르면 먼저 바뀐 것이다. */
    updated_at: string
    stage: ApplicantStage
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

/** 고치는 값만 담는다. 없는 값은 그대로 두고, 빈 문자열은 값을 지운다. */
export interface UpdateApplicantCommand extends Omit<ApplicantChanges, 'memo'> {
    applicant_id: number
    /** 화면이 받은 수정시각. 시트와 다르면 먼저 바뀐 것이다. */
    updated_at: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface UpdateApplicantMemoCommand {
    applicant_id: number
    /** 화면이 받은 수정시각. 시트와 다르면 먼저 바뀐 것이다. */
    updated_at: string
    memo: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface DeleteApplicantCommand {
    applicant_id: number
    /** 화면이 받은 수정시각. 시트와 다르면 먼저 바뀐 것이다. */
    updated_at: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

/** 지원자. 보는 사람에게 보내지 않는 값은 필드 자체가 없다. */
export interface ApplicantResult {
    applicant_id: number
    name: string
    stage: ApplicantStage
    interview_round: number
    applied_on: string
    career_summary: string
    portfolio_link: string | null
    /** 보드를 볼 수 있는 모두에게 담는다. */
    skills: string[]
    /** 전부 볼 수 있는 사람에게만 담는다. */
    source_applicant_id?: number | null
    /** 전부 볼 수 있는 사람에게만 담는다. */
    phone?: string
    /** 연봉을 볼 수 있는 사람에게만 담는다. */
    resume_link?: string | null
    /** 옮긴 시각을 읽을 수 없으면 null. */
    days_in_stage?: number | null
    is_overdue?: boolean
    desired_salary?: string
    memo?: string
    /** 시트의 메모_수정시각. 비어 있으면 빈 문자열. */
    memo_updated_at?: string
    email?: string
    /** 시트의 수정시각. 먼저 바뀐 지원자를 덮어쓰지 않는 데 쓴다. */
    updated_at?: string
}

export interface BoardResult {
    posting: PostingResult
    interviewer_count: number
    /** 초대된 사람의 이름과 메일. 전부 볼 수 있는 사람에게만 담는다. */
    invitations?: InterviewerResult[]
    applicants: ApplicantResult[]
    /** 단계를 알 수 없어 뺀 인원 수. 전부 볼 수 있는 사람에게만 담는다. */
    excluded_count?: number
}

/** 칸별 인원 수. */
export type StageCountsResult = Record<BoardStage, number>

/** 목록의 공고 하나. 지원자를 볼 수 없는 공고에는 인원 수와 주황 개수 필드가 없다. */
export interface PostingSummaryResult extends PostingResult {
    can_view_applicants: boolean
    stage_counts?: StageCountsResult
    overdue_count?: number
}

export interface ExtractResumeCommand {
    /** PDF의 base64. */
    file: string
    /** 화면에 보인 AI. */
    provider: AiProvider
}

/** 이력서에서 읽은 값. 저장하지 않는다. */
export interface ResumeExtractResult {
    name: string | null
    email: string | null
    career_summary: string | null
    desired_salary: string | null
    /** 찾았지만 쓸 수 없어 비운 값의 이름. */
    invalid_fields: string[]
    /** 실제로 읽은 AI. */
    provider: AiProvider
}

export function toResumeExtractResult(
    { name, email, career_summary, desired_salary }: Omit<ResumeExtractResult, 'invalid_fields' | 'provider'>,
    invalid_fields: string[],
    provider: AiProvider,
): ResumeExtractResult {
    return { name, email, career_summary, desired_salary, invalid_fields, provider }
}

/** 볼 수 있는 범위에 맞는 값만 담는다. */
export function toApplicantResult(
    applicant: Applicant & { stage: ApplicantStage },
    scope: Exclude<ViewScope, 'NONE'>,
    today: Date,
): ApplicantResult {
    // 연봉을 볼 수 없는 사람에게는 입사 프로세스 단계의 기간도 보내지 않는다
    const hidesPeriod = scope === 'WITHOUT_SALARY' && applicant.stage === 'ONBOARDING'
    return {
        applicant_id: applicant.applicant_id!,
        name: applicant.name,
        stage: applicant.stage,
        interview_round: applicant.interview_round ?? 1,
        applied_on: applicant.applied_on,
        career_summary: applicant.career_summary,
        portfolio_link: applicant.portfolioWebLink(),
        skills: applicant.skills,
        ...(!hidesPeriod && { days_in_stage: applicant.daysInStage(today), is_overdue: applicant.isOverdue(today) }),
        // 이력서 PDF에는 연봉이 적혀 있을 수 있어 연봉과 같이 막는다
        ...(scope !== 'WITHOUT_SALARY' && { resume_link: applicant.resumeWebLink(), desired_salary: applicant.desired_salary }),
        ...(scope === 'FULL' && {
            memo: applicant.memo,
            memo_updated_at: applicant.memo_updated_at,
            email: applicant.email,
            phone: applicant.phone,
            source_applicant_id: applicant.source_applicant_id,
            updated_at: applicant.updated_at,
        }),
    }
}
