import { DomainError } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

export class Account {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly account_num: number | null
    readonly email: string
    sub: string
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<Account>) {
        this.account_num = fields.account_num
        this.email = fields.email
        this.sub = fields.sub
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 저장할 새 계정을 만든다. 메일은 앞뒤 공백을 지우고 소문자로 바꾼다. 비어 있으면 에러를 낸다. */
    static create(email: string, at: string): Account {
        const normalized = email.trim().toLowerCase()
        if (normalized === '') {
            throw new DomainError('email은 필수입니다')
        }
        return new Account({
            account_num: null,
            email: normalized,
            sub: '',
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
    }

    /** sub를 저장한다. 한 번 저장한 sub는 바꿀 수 없다. */
    saveSub(sub: string, at: string): void {
        const trimmed = sub.trim()
        if (trimmed === '') {
            throw new DomainError('sub는 필수입니다')
        }
        if (this.sub !== '') {
            throw new DomainError(`이미 sub가 저장된 계정입니다: ${this.account_num}`)
        }
        this.sub = trimmed
        this.updated_at = at
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }

    /** 삭제 시각을 비우고 수정 시각을 기록한다. 삭제되지 않은 계정이면 에러를 낸다. */
    restore(at: string): void {
        if (this.isActive()) {
            throw new DomainError(`삭제되지 않은 계정입니다: ${this.account_num}`)
        }
        this.deleted_at = ''
        this.updated_at = at
    }

    /** 삭제되지 않은 계정인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }
}
