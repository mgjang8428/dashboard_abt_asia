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
  /** 동기화 경고 사유. 없으면 빈 문자열. */
  sync_warning: string
}

/** 동기화로 삭제된 직원. 보기만 한다. */
export interface DeletedUser {
  employee_id: number
  employee_no: string
  name: string
  corporation: string
  team: string
  deleted_at: string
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

/** 임의 사용자를 등록할 때 보내는 값. */
export interface NewUser {
  name: string
  email: string
  role_id: number
  corporation: string
  team: string
  part: string
}

/** 임의 사용자를 수정할 때 보내는 값. 빈 값도 모두 보낸다. */
export interface UserUpdate {
  account_id: number
  name: string
  email: string
  corporation: string
  team: string
  part: string
}

export async function getUsers(): Promise<UserList> {
  return (await api.get<UserList>('/admin/users')).data
}

/** 삭제된 직원을 삭제 시각의 최신순으로 받는다. */
export async function getDeletedUsers(): Promise<DeletedUser[]> {
  return (await api.get<DeletedUser[]>('/admin/users/deleted')).data
}

/** 활성으로 바꾸거나 차단하고, 바뀐 사용자를 받는다. */
export async function changeStatus(accountId: number, status: AccountStatus): Promise<User> {
  return (await api.put<User>('/admin/users/status', { account_id: accountId, status })).data
}

/** 권한을 바꾸고, 바뀐 사용자를 받는다. */
export async function changeRole(accountId: number, roleId: number): Promise<User> {
  return (await api.put<User>('/admin/users/role', { account_id: accountId, role_id: roleId })).data
}

/** 임의 사용자를 등록하고, 만든 사용자를 받는다. */
export async function createUser(user: NewUser): Promise<User> {
  return (await api.post<User>('/admin/users', user)).data
}

/** 임의 사용자의 정보를 바꾸고, 바뀐 사용자를 받는다. */
export async function updateUser(user: UserUpdate): Promise<User> {
  return (await api.put<User>('/admin/users', user)).data
}

/** 임의 사용자를 삭제한다. */
export async function deleteUser(accountId: number): Promise<void> {
  await api.delete('/admin/users', { account_id: String(accountId) })
}
