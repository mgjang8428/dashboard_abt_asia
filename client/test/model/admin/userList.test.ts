import { describe, expect, it } from 'vitest'
import type { User } from '../../../src/model/admin/userApi.ts'
import { addUser, countUsers, filterUsers, removeUser, replaceUser, type UserFilter } from '../../../src/model/admin/userList.ts'

const user = (account_id: number, values: Partial<User> = {}): User => ({
  account_id,
  type: 'EMPLOYEE',
  employee_no: `E${account_id}`,
  name: `사용자${account_id}`,
  corporation: '',
  team: '',
  part: '',
  email: `user${account_id}@example.com`,
  role_id: 3,
  status: 'ACTIVE',
  has_logged_in: false,
  is_me: false,
  created_at: '2026-12-24T10:00:00+09:00',
  sync_warning: '',
  ...values,
})

const users = [
  user(1, { name: '홍길동', email: 'hong@example.com' }),
  user(2, { name: '김철수', email: 'Chulsoo@Example.com', status: 'BLOCKED' }),
  user(3, { name: '박영희', email: 'young@example.com' }),
  user(4, { name: '김외부', email: 'guest@example.com', type: 'CUSTOM', employee_no: '' }),
]

const ids = (filter: Partial<UserFilter>) =>
  filterUsers(users, { type: 'EMPLOYEE', search: '', status: 'ALL', ...filter }).map((found) => found.account_id)

describe('filterUsers', () => {
  it('고른 탭의 사용자만 한글 이름순으로 돌려준다', () => {
    expect(ids({})).toEqual([2, 3, 1])
    expect(ids({ type: 'CUSTOM' })).toEqual([4])
  })

  it('원래 목록의 순서는 바꾸지 않는다', () => {
    ids({})

    expect(users.map((found) => found.account_id)).toEqual([1, 2, 3, 4])
  })

  it.each([
    ['이름', '길동', [1]],
    ['메일(대소문자 무시)', 'CHULSOO@example', [2]],
    ['앞뒤 공백을 뺀 값', '  영희 ', [3]],
    ['공백뿐인 값', '   ', [2, 3, 1]],
    ['없는 값', '없음', []],
  ])('%s으로 검색한다', (_name, search, expected) => {
    expect(ids({ search })).toEqual(expected)
  })

  it('상태로 거른다', () => {
    expect(ids({ status: 'ACTIVE' })).toEqual([3, 1])
    expect(ids({ status: 'BLOCKED' })).toEqual([2])
  })

  it('탭, 검색, 상태를 함께 적용한다', () => {
    expect(ids({ search: '김', status: 'BLOCKED' })).toEqual([2])
    expect(ids({ search: '김', status: 'ACTIVE' })).toEqual([])
    expect(ids({ type: 'CUSTOM', search: '김', status: 'ACTIVE' })).toEqual([4])
  })
})

describe('filterUsers: 성명이 빈 사용자', () => {
  it('이메일로 정렬한다', () => {
    const list = [user(1, { name: 'c' }), user(2, { name: '', email: 'b@example.com' }), user(3, { name: 'a' })]

    const shown = filterUsers(list, { type: 'EMPLOYEE', search: '', status: 'ALL' })

    expect(shown.map((found) => found.account_id)).toEqual([3, 2, 1])
  })
})

describe('countUsers', () => {
  it('탭의 전체 인원을 센다', () => {
    expect(countUsers(users, 'EMPLOYEE')).toBe(3)
    expect(countUsers(users, 'CUSTOM')).toBe(1)
    expect(countUsers([], 'CUSTOM')).toBe(0)
  })
})

describe('replaceUser', () => {
  it('계정 번호가 같은 한 명만 바꾸고 원래 목록은 두어, 연달아 바꿔도 서로 남는다', () => {
    const first = replaceUser(users, { ...users[0], status: 'BLOCKED' })
    const second = replaceUser(first, { ...users[2], role_id: 1 })

    expect(second.map(({ status, role_id }) => [status, role_id])).toEqual([
      ['BLOCKED', 3],
      ['BLOCKED', 3],
      ['ACTIVE', 1],
      ['ACTIVE', 3],
    ])
    expect(users[0].status).toBe('ACTIVE')
  })
})

describe('addUser', () => {
  it('원래 목록은 두고 새 사용자를 넣으며, 화면에서는 이름순에 놓인다', () => {
    const added = addUser(users, user(5, { name: '강새로', type: 'CUSTOM' }))

    const shown = filterUsers(added, { type: 'CUSTOM', search: '', status: 'ALL' })
    expect(shown.map((found) => found.account_id)).toEqual([5, 4])
    expect(users).toHaveLength(4)
  })
})

describe('removeUser', () => {
  it('계정 번호가 같은 한 명만 빼고 원래 목록은 둔다', () => {
    expect(removeUser(users, 2).map((found) => found.account_id)).toEqual([1, 3, 4])
    expect(users).toHaveLength(4)
  })
})
