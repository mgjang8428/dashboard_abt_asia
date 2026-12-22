import type { Account } from '../entity/account.ts'

/** 저장된 계정. */
export interface AccountResult {
    account_num: number
    email: string
    /** Google 계정 고유 ID. 로그인한 적이 없으면 빈 문자열. */
    sub: string
    created_at: string
    updated_at: string
    /** 비어 있으면 유효한 계정, 값이 있으면 소프트 삭제된 계정. */
    deleted_at: string
}

/** 저장된 계정에만 쓴다. 저장하기 전에는 번호가 없다. */
export function toAccountResult(account: Account): AccountResult {
    return {
        account_num: account.account_num!,
        email: account.email,
        sub: account.sub,
        created_at: account.created_at,
        updated_at: account.updated_at,
        deleted_at: account.deleted_at,
    }
}
