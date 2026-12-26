import type { EmployeeResult, SheetPlaceResult } from '../../employee/dto/employeeDto.ts'
import type { ViewScope } from '../entity/viewScope.ts'

export type { ViewScope }

export interface CreateInvitationCommand {
    posting_id: string
    /** 초대받을 직원 번호. */
    participant_id: number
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
    name: string
    team: string
    part: string
}

/** 공고의 면접관. 두 목록은 같은 사람을 같은 순서로 담는다. */
export interface InterviewersResult {
    interviewers: string[]
    invitations: InterviewerResult[]
}

/** 초대할 수 있는 사람. */
export interface CandidateResult {
    employee_id: number
    name: string
    team: string
    part: string
}

export interface CandidatesResult {
    /** 가나다순. */
    candidates: CandidateResult[]
    /** 최근에 초대한 사람의 직원 번호. 모두 candidates에 있다. */
    recent_ids: number[]
}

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

export function toInterviewerResult(invitationId: number, { name, team, part }: EmployeeResult): InterviewerResult {
    return { invitation_id: invitationId, name, team, part }
}

export function toInterviewersResult(invitations: InterviewerResult[]): InterviewersResult {
    return { interviewers: invitations.map(({ name }) => name), invitations }
}

export function toCandidateResult({ employee_id, name, team, part }: EmployeeResult): CandidateResult {
    return { employee_id, name, team, part }
}
