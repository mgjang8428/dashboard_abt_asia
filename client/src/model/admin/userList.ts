import { displayName } from '../displayName.ts'
import type { AccountStatus, User, UserType } from './userApi.ts'

/** 관리자 권한의 번호. */
export const ADMIN_ROLE_ID = 1
/** 일반 권한의 번호. 등록할 때 처음 골라 두는 값이다. */
export const GENERAL_ROLE_ID = 3

export interface UserFilter {
  type: UserType
  /** 이름이나 메일의 일부. 비어 있으면 모두. */
  search: string
  status: AccountStatus | 'ALL'
}

/** 탭, 검색어, 상태를 모두 적용해 이름순으로 돌려준다. */
export function filterUsers(users: User[], { type, search, status }: UserFilter): User[] {
  const keyword = search.trim().toLowerCase()
  return users
    .filter((user) => user.type === type)
    .filter((user) => status === 'ALL' || user.status === status)
    .filter((user) => user.name.toLowerCase().includes(keyword) || user.email.toLowerCase().includes(keyword))
    .sort((a, b) => displayName(a.name, a.email).localeCompare(displayName(b.name, b.email), 'ko'))
}

/** 탭에 보여줄 인원. 검색, 상태 거르기와 상관없다. */
export function countUsers(users: User[], type: UserType): number {
  return users.filter((user) => user.type === type).length
}

/** 바뀐 사용자 한 명만 바꿔 넣은 새 목록. */
export function replaceUser(users: User[], changed: User): User[] {
  return users.map((user) => (user.account_id === changed.account_id ? changed : user))
}

/** 새로 만든 사용자를 넣은 새 목록. 화면은 이름순으로 다시 정렬한다. */
export function addUser(users: User[], added: User): User[] {
  return [...users, added]
}

/** 삭제한 사용자를 뺀 새 목록. */
export function removeUser(users: User[], accountId: number): User[] {
  return users.filter((user) => user.account_id !== accountId)
}
