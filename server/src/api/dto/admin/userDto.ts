import { DomainError } from '../../../common/errors.ts'
import type { UserResult } from '../../../domain/account/dto/accountDto.ts'
import type { AccountStatus } from '../../../domain/account/entity/account.ts'
import type { RoleResult } from '../../../domain/role/dto/roleDto.ts'
import type { ApiRequest } from '../../types.ts'

export interface ChangeStatusRequest {
    account_id: number
    status: AccountStatus
}

export interface ChangeRoleRequest {
    account_id: number
    role_id: number
}

export interface UserResponse {
    account_id: number
    /** EMPLOYEE: 사번이 있는 직원, CUSTOM: 관리자가 등록한 임의 사용자. */
    type: 'EMPLOYEE' | 'CUSTOM'
    employee_no: string
    name: string
    corporation: string
    team: string
    part: string
    email: string
    role_id: number
    status: AccountStatus
    has_logged_in: boolean
    /** 요청한 관리자 자신인지. */
    is_me: boolean
    created_at: string
}

export interface UserListResponse {
    users: UserResponse[]
    /** 고를 수 있는 권한. */
    roles: { role_id: number, name: string }[]
}

export function parseChangeStatusRequest({ data }: ApiRequest): ChangeStatusRequest {
    const { account_id, status } = (data ?? {}) as { account_id?: unknown, status?: unknown }
    if (status !== 'ACTIVE' && status !== 'BLOCKED') {
        throw new DomainError('status는 ACTIVE 또는 BLOCKED여야 합니다')
    }
    return { account_id: requireId(account_id, 'account_id'), status }
}

export function parseChangeRoleRequest({ data }: ApiRequest): ChangeRoleRequest {
    const { account_id, role_id } = (data ?? {}) as { account_id?: unknown, role_id?: unknown }
    return { account_id: requireId(account_id, 'account_id'), role_id: requireId(role_id, 'role_id') }
}

/** 화면에 필요한 값만 담는다. sub는 보내지 않고 로그인한 적이 있는지만 알린다. */
export function toUserResponse({ account, employee }: UserResult, myAccountId: number): UserResponse {
    return {
        account_id: account.account_id,
        type: employee.is_custom ? 'CUSTOM' : 'EMPLOYEE',
        employee_no: employee.employee_no,
        name: employee.name,
        corporation: employee.corporation,
        team: employee.team,
        part: employee.part,
        email: account.email,
        role_id: account.role_id,
        status: account.status,
        has_logged_in: account.sub !== '',
        is_me: account.account_id === myAccountId,
        created_at: account.created_at,
    }
}

export function toUserListResponse(users: UserResult[], roles: RoleResult[], myAccountId: number): UserListResponse {
    return {
        users: users.map((user) => toUserResponse(user, myAccountId)),
        roles: roles.map(({ role_id, name }) => ({ role_id, name })),
    }
}

/** 1 이상의 정수인지 확인한다. */
function requireId(value: unknown, name: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
