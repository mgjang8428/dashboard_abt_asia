import type { UserResult } from '../../account/dto/accountDto.ts'
import type { EmployeeResult, SheetPlaceResult } from '../../employee/dto/employeeDto.ts'
import type { ViewScope } from '../entity/viewScope.ts'

export type { ViewScope }

/** 안내를 보고 확인한 일. */
export type InviteConfirm = 'REGISTER' | 'ACTIVATE' | 'ACTIVATE_ONLY'

export interface CreateInvitationCommand {
    posting_id: string
    /** 초대받을 사람의 메일. 정리하기 전의 값이다. */
    email: string
    /** 처음 요청에는 없다. */
    confirm?: InviteConfirm
    /** ACTIVATE, ACTIVATE_ONLY일 때 안내에서 받은 계정 번호. */
    account_id?: number
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface AddInvitationCommand {
    posting_id: string
    participant_id: number
    /** 초대한 관리자의 직원 번호. */
    inviter_id: number
}

export interface CancelInvitationCommand {
    invitation_id: number
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

/** 볼 수 있는 범위를 알고 싶은 사람과 공고. */
export interface FindViewScopeQuery {
    is_admin: boolean
    role_id: number
    /** 초대는 직원 번호로 확인한다. */
    employee_id: number
    posting_ids: string[]
}

/** 공고에 초대된 사람. */
export interface InterviewerResult {
    invitation_id: number
    /** 성명을 모르면 빈 문자열. */
    name: string
    /** 유효한 계정이 없으면 빈 문자열. */
    email: string
}

/** 보드 하나에 필요한 초대 정보. 볼 수 없는 공고에는 범위만 있다. */
export type BoardInvitationResult =
    | { view_scope: 'NONE' }
    | {
        view_scope: Exclude<ViewScope, 'NONE'>
        interviewer_count: number
        /** 초대된 사람의 이름과 메일. 전부 볼 수 있는 공고에만 담는다. */
        invitations?: InterviewerResult[]
    }

/** 공고의 초대 목록. */
export interface InterviewersResult {
    invitations: InterviewerResult[]
}

/** 초대할 때 추천할 사람. */
export interface CandidateResult {
    /** 성명을 모르면 빈 문자열. */
    name: string
    email: string
}

export interface CandidatesResult {
    candidates: CandidateResult[]
}

/** 초대했거나, 활성으로만 바꿨거나, 이미 초대돼 있었다. */
export interface InvitedResult extends InterviewersResult {
    result: 'INVITED' | 'ACTIVATED' | 'ALREADY_INVITED'
}

/** 처음 보는 메일이라 확인이 필요하다. 아무것도 쓰지 않았다. */
export interface NotRegisteredResult {
    result: 'NOT_REGISTERED'
    is_company_email: boolean
}

/** 차단된 사람이라 확인이 필요하다. 아무것도 쓰지 않았다. */
export interface BlockedResult {
    /** BLOCKED_INVITED는 이미 초대된 사람이다. */
    result: 'BLOCKED' | 'BLOCKED_INVITED'
    account_id: number
    name: string
    email: string
}

export type InviteResult = InvitedResult | NotRegisteredResult | BlockedResult

/** 취소 결과. */
export interface CanceledInvitationResult {
    posting_id: string
    participant_id: number
    /** 이미 취소돼 있어 바꾼 것이 없으면 false. */
    changed: boolean
}

/** 초기화가 지울 초대를 고르는 데 쓰는 초대 탭 전체. */
export interface InvitationResetSnapshotResult {
    /** 취소한 초대까지 포함한다. */
    invitations: { row_number: number, participant_id: number, inviter_id: number }[]
    /** 번호 칸이 잘못된 칸. */
    invalid_places: SheetPlaceResult[]
}

export function toCandidatesResult(users: UserResult[]): CandidatesResult {
    return { candidates: users.map(({ account, employee }) => ({ name: employee.name, email: account.email })) }
}

export function toInterviewerResult(invitationId: number, { name }: EmployeeResult, email: string): InterviewerResult {
    return { invitation_id: invitationId, name, email }
}

export function toInterviewersResult(invitations: InterviewerResult[]): InterviewersResult {
    return { invitations }
}
