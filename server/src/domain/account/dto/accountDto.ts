import type { EmployeeResult, SheetPlaceResult } from '../../employee/dto/employeeDto.ts'
import type { Account, AccountStatus } from '../entity/account.ts'

export interface CreateAccountCommand {
    /** 계정을 쓸 직원의 번호. */
    employee_id: number
    email: string
    role_id: number
}

export interface CreateCustomUserCommand {
    name: string
    email: string
    role_id: number
    corporation: string
    team: string
    part: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface UpdateCustomUserCommand {
    account_id: number
    name: string
    email: string
    corporation: string
    team: string
    part: string
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface DeleteCustomUserCommand {
    account_id: number
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface ChangeStatusCommand {
    account_id: number
    status: AccountStatus
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

export interface ChangeRoleCommand {
    account_id: number
    role_id: number
    /** 요청한 관리자의 계정 번호. */
    requester_id: number
}

/** 저장된 계정. */
export interface AccountResult {
    account_id: number
    employee_id: number
    email: string
    /** Google 계정 고유 ID. 로그인한 적이 없으면 빈 문자열. */
    sub: string
    status: AccountStatus
    role_id: number
    is_admin: boolean
    created_at: string
    updated_at: string
    /** 비어 있으면 유효한 계정, 값이 있으면 소프트 삭제된 계정. */
    deleted_at: string
}

/** 메일이 같은 계정. */
export interface EmailAccountsResult {
    /** 삭제된 계정까지 포함한다. */
    accounts: AccountResult[]
    /** 번호 칸이 잘못된 행이 있으면 고칠 위치를 알리는 말, 없으면 null. */
    invalid_rows_message: string | null
}

/** 사용자. 계정과 그 계정을 쓰는 직원을 합친 것이다. */
export interface UserResult {
    account: AccountResult
    employee: EmployeeResult
}

/** 저장된 계정에만 쓴다. 저장하기 전에는 번호가 없다. */
export function toAccountResult(account: Account): AccountResult {
    return {
        account_id: account.account_id!,
        employee_id: account.employee_id,
        email: account.email,
        sub: account.sub,
        status: account.status,
        role_id: account.role_id,
        is_admin: account.isAdmin(),
        created_at: account.created_at,
        updated_at: account.updated_at,
        deleted_at: account.deleted_at,
    }
}

/** 동기화로 기존 계정 하나를 바꾸는 값. */
export interface SyncAccountChange {
    account_id: number
    /** RESTORE는 삭제된 계정을 되살리고, DELETE는 소프트 삭제한다. */
    action: 'UPDATE' | 'RESTORE' | 'DELETE'
    /** true면 차단한다. false면 상태를 그대로 둔다. */
    block: boolean
    /** 바꿀 메일. 없으면 그대로 둔다. */
    email?: string
}

/** 동기화로 여러 계정을 한 번에 추가하고 바꾼다. */
export interface SyncAccountCommand {
    creates: (CreateAccountCommand & { status: AccountStatus })[]
    changes: SyncAccountChange[]
}

/** 초기화가 지울 계정을 고르는 데 쓰는 계정 탭 전체. */
export interface AccountResetSnapshotResult {
    /** 삭제된 계정까지 포함한다. */
    accounts: { row_number: number, account_id: number, employee_id: number }[]
    /** 번호 칸이 잘못됐거나 계정_id가 겹치는 칸. */
    invalid_places: SheetPlaceResult[]
}

/** 번호 칸이 잘못돼 읽을 수 없는 계정 행. */
export interface InvalidAccountRowResult {
    sheet_name: string
    row_number: number
    column: string
    /** 계정_id를 읽을 수 없으면 null. */
    account_id: number | null
    /** 직원_id도 읽을 수 없으면 null. */
    employee_id: number | null
    email: string
}

/** 동기화가 비교할 계정 탭 전체. */
export interface AccountSnapshotResult {
    /** 삭제된 계정까지 포함한다. */
    accounts: AccountResult[]
    invalid_rows: InvalidAccountRowResult[]
}
