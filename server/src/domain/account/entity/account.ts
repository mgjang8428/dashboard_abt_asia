import { DomainError } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

/** ACTIVE만 로그인할 수 있다. */
export type AccountStatus = 'ACTIVE' | 'BLOCKED'

/** 권한 탭에서 관리자의 번호. */
const ADMIN_ROLE_ID = 1

/** 앞에 이름, 뒤에 점이 있는 도메인이 있는지만 본다. 실제로 있는 메일인지는 로그인할 때 알 수 있다. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

/** 새 계정을 만들 때 정하는 값. */
type NewAccount = Pick<Account, 'employee_id' | 'email' | 'role_id'>

/** 만들 때 상태를 넘기지 않으면 활성이다. */
type NewAccountOptions = { status?: AccountStatus }

/** 로그인 계정. 직원 한 명에 하나씩 있다. */
export class Account {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly account_id: number | null
    readonly employee_id: number
    email: string
    /** Google 계정 고유 ID. 로그인한 적이 없으면 빈 문자열. */
    sub: string
    status: AccountStatus
    role_id: number
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<Account>) {
        this.account_id = fields.account_id
        this.employee_id = fields.employee_id
        this.email = fields.email
        this.sub = fields.sub
        this.status = fields.status
        this.role_id = fields.role_id
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 저장할 새 계정을 만든다. 메일은 앞뒤 공백을 지우고 소문자로 바꾼다. 비어 있거나 메일 형식이 아니면 에러를 낸다. */
    static create({ employee_id, email, role_id, status = 'ACTIVE' }: NewAccount & NewAccountOptions, at: string): Account {
        return new Account({
            account_id: null,
            employee_id,
            email: Account.normalizeEmail(email),
            sub: '',
            status,
            role_id,
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
    }

    /** 메일을 저장하는 형식으로 바꾼다. 비어 있거나 메일 형식이 아니면 에러를 낸다. */
    static normalizeEmail(email: string): string {
        const normalized = email.trim().toLowerCase()
        if (normalized === '') {
            throw new DomainError('메일은 필수입니다')
        }
        if (!EMAIL_PATTERN.test(normalized)) {
            throw new DomainError(`메일 형식이 아닙니다: ${normalized}`)
        }
        return normalized
    }

    /**
     * 메일을 바꾸고 수정 시각을 기록한다. 이미 같은 메일이면 그대로 두고 false를 반환한다.
     * 로그인한 뒤에는 sub로 연결돼 있어, 메일만 바꾸면 예전 사람이 계속 들어오므로 에러를 낸다.
     */
    changeEmail(email: string, at: string): boolean {
        if (email.trim().toLowerCase() === this.email) {
            return false
        }
        if (this.sub !== '') {
            throw new DomainError('로그인한 적이 있는 사용자의 메일은 바꿀 수 없습니다. 삭제하고 새로 등록해 주세요')
        }
        this.email = Account.normalizeEmail(email)
        this.updated_at = at
        return true
    }

    /**
     * 동기화가 원본의 메일로 맞춘다. 로그인한 적이 있어도 메일만 바꾸고 sub는 그대로 둔다.
     * 이미 같은 메일이면 그대로 두고 false를 반환한다.
     */
    syncEmail(email: string, at: string): boolean {
        const normalized = Account.normalizeEmail(email)
        if (normalized === this.email) {
            return false
        }
        this.email = normalized
        this.updated_at = at
        return true
    }

    /** sub를 저장한다. 한 번 저장한 sub는 바꿀 수 없다. */
    saveSub(sub: string, at: string): void {
        const trimmed = sub.trim()
        if (trimmed === '') {
            throw new DomainError('sub는 필수입니다')
        }
        if (this.sub !== '') {
            throw new DomainError(`이미 sub가 저장된 계정입니다: ${this.account_id}`)
        }
        this.sub = trimmed
        this.updated_at = at
    }

    /** 상태를 바꾸고 수정 시각을 기록한다. 이미 같은 상태면 그대로 두고 false를 반환한다. */
    changeStatus(status: AccountStatus, at: string): boolean {
        if (this.status === status) {
            return false
        }
        this.status = status
        this.updated_at = at
        return true
    }

    /** 권한을 바꾸고 수정 시각을 기록한다. 이미 같은 권한이면 그대로 두고 false를 반환한다. */
    changeRole(roleId: number, at: string): boolean {
        if (this.role_id === roleId) {
            return false
        }
        this.role_id = roleId
        this.updated_at = at
        return true
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }

    /** 삭제 시각을 비우고 수정 시각을 기록한다. 삭제되지 않은 계정이면 에러를 낸다. */
    restore(at: string): void {
        if (this.isActive()) {
            throw new DomainError(`삭제되지 않은 계정입니다: ${this.account_id}`)
        }
        this.deleted_at = ''
        this.updated_at = at
    }

    /** 삭제되지 않은 계정인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 관리자인지 확인한다. */
    isAdmin(): boolean {
        return this.role_id === ADMIN_ROLE_ID
    }
}
