import { DomainError } from '../../../common/errors.ts'
import type { UserResult } from '../../../domain/account/dto/accountDto.ts'
import type { AccountStatus } from '../../../domain/account/entity/account.ts'
import type { EmployeeResult } from '../../../domain/employee/dto/employeeDto.ts'
import type { RoleResult } from '../../../domain/role/dto/roleDto.ts'
import type { ApiRequest } from '../../types.ts'

export interface CreateUserRequest {
    name: string
    email: string
    role_id: number
    corporation: string
    team: string
    part: string
}

export interface UpdateUserRequest {
    account_id: number
    name: string
    email: string
    corporation: string
    team: string
    part: string
}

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
    /** 동기화 경고 사유. 없으면 빈 문자열. */
    sync_warning: string
}

export interface DeletedUserResponse {
    employee_id: number
    employee_no: string
    name: string
    corporation: string
    team: string
    deleted_at: string
}

export interface UserListResponse {
    users: UserResponse[]
    /** 고를 수 있는 권한. */
    roles: { role_id: number, name: string }[]
}

export function parseCreateUserRequest({ data }: ApiRequest): CreateUserRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return { ...parseProfile(body), role_id: requireId(body.role_id, 'role_id') }
}

export function parseUpdateUserRequest({ data }: ApiRequest): UpdateUserRequest {
    const body = (data ?? {}) as Record<string, unknown>
    return { ...parseProfile(body), account_id: requireId(body.account_id, 'account_id') }
}

/** 지울 사용자의 계정 번호. params의 값은 문자열이다. */
export function parseDeleteUserRequest({ params }: ApiRequest): number {
    const value = params?.account_id
    return requireId(typeof value === 'string' && value !== '' ? Number(value) : undefined, 'account_id')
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
        sync_warning: employee.sync_warning,
    }
}

/** 삭제된 직원 목록. 메일 등 계정의 값은 담지 않는다. */
export function toDeletedUserListResponse(employees: EmployeeResult[]): DeletedUserResponse[] {
    return employees.map(({ employee_id, employee_no, name, corporation, team, deleted_at }) => ({
        employee_id, employee_no, name, corporation, team, deleted_at,
    }))
}

export function toUserListResponse(users: UserResult[], roles: RoleResult[], myAccountId: number): UserListResponse {
    return {
        users: users.map((user) => toUserResponse(user, myAccountId)),
        roles: roles.map(({ role_id, name }) => ({ role_id, name })),
    }
}

/** 임의 사용자의 정보를 꺼낸다. 빈 값을 넣을 수 있는 항목도 빠뜨리면 에러를 내서, 저장된 값이 모르게 지워지지 않게 한다. */
function parseProfile(body: Record<string, unknown>): Omit<UpdateUserRequest, 'account_id'> {
    return {
        name: requireText(body.name, 'name'),
        email: requireText(body.email, 'email'),
        corporation: requireText(body.corporation, 'corporation'),
        team: requireText(body.team, 'team'),
        part: requireText(body.part, 'part'),
    }
}

/** 문자열인지 확인한다. 빈 문자열은 허용한다. */
function requireText(value: unknown, name: string): string {
    if (typeof value !== 'string') {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}

/** 1 이상의 정수인지 확인한다. */
function requireId(value: unknown, name: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
        throw new DomainError(`${name}이(가) 올바르지 않습니다`)
    }
    return value
}
