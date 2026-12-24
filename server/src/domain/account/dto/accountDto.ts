import type { Account, AccountStatus } from '../entity/account.ts'

export interface CreateAccountCommand {
    /** 계정을 쓸 직원의 번호. */
    employee_id: number
    email: string
    role_id: number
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
