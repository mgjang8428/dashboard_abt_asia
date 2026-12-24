import { api } from '../../api/api.ts'

/** 직원(사번이 있음)과 임의 사용자(사번이 없음). */
export type UserType = 'EMPLOYEE' | 'CUSTOM'

export type AccountStatus = 'ACTIVE' | 'BLOCKED'

/** 사용자 한 명. 계정과 그 직원을 합친 것이다. */
export interface User {
  account_id: number
  type: UserType
  employee_no: string
  name: string
  corporation: string
  team: string
  part: string
  email: string
  role_id: number
  status: AccountStatus
  has_logged_in: boolean
  /** 로그인한 관리자 자신인지. */
  is_me: boolean
  created_at: string
}

export interface Role {
  role_id: number
  name: string
}

export interface UserList {
  users: User[]
  /** 고를 수 있는 권한. */
  roles: Role[]
}

export async function getUsers(): Promise<UserList> {
  return (await api.get<UserList>('/admin/users')).data
}

/** 활성으로 바꾸거나 차단하고, 바뀐 사용자를 받는다. */
export async function changeStatus(accountId: number, status: AccountStatus): Promise<User> {
  return (await api.put<User>('/admin/users/status', { account_id: accountId, status })).data
}

/** 권한을 바꾸고, 바뀐 사용자를 받는다. */
export async function changeRole(accountId: number, roleId: number): Promise<User> {
  return (await api.put<User>('/admin/users/role', { account_id: accountId, role_id: roleId })).data
}
