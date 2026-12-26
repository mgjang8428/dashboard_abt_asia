import { describe, expect, it } from 'vitest'
import type { Role, User } from '../../../src/admin/model/userApi.ts'
import { emptyUserForm, toNewUser, toUserForm, toUserUpdate, type UserForm } from '../../../src/admin/model/userForm.ts'

const roles: Role[] = [
  { role_id: 1, name: '관리자' },
  { role_id: 4, name: '일반' },
]

const form: UserForm = {
  name: ' 김외부 ',
  email: ' guest@example.com ',
  role_id: 4,
  corporation: ' 법인 ',
  team: '  ',
  part: '',
}

const user: User = {
  account_id: 7,
  type: 'CUSTOM',
  employee_no: '',
  name: '김외부',
  corporation: '',
  team: '',
  part: '',
  email: 'old@example.com',
  role_id: 1,
  status: 'ACTIVE',
  has_logged_in: false,
  is_me: false,
  created_at: '2026-12-24T10:00:00+09:00',
  sync_warning: '',
}

describe('emptyUserForm', () => {
  it('일반 권한을 골라 둔다', () => {
    expect(emptyUserForm(roles).role_id).toBe(4)
  })

  it('일반 권한이 없으면 고르지 않은 상태로 둔다', () => {
    expect(emptyUserForm([roles[0]]).role_id).toBeNull()
  })
})

describe('toUserForm', () => {
  it('수정할 사용자의 값을 채운다', () => {
    expect(toUserForm(user)).toEqual({
      name: '김외부',
      email: 'old@example.com',
      role_id: 1,
      corporation: '',
      team: '',
      part: '',
    })
  })
})

describe('toNewUser', () => {
  it('앞뒤 공백을 빼고, 빈 항목도 빈 문자열로 담는다', () => {
    expect(toNewUser(form)).toEqual({
      name: '김외부',
      email: 'guest@example.com',
      role_id: 4,
      corporation: '법인',
      team: '',
      part: '',
    })
  })

  it.each([
    ['성명', { name: '   ' }, '성명을 입력해 주세요'],
    ['메일', { email: '' }, '메일을 입력해 주세요'],
    ['권한', { role_id: null }, '권한을 골라 주세요'],
  ])('%s이 없으면 안내를 돌려준다', (_name, values, message) => {
    expect(toNewUser({ ...form, ...values })).toBe(message)
  })
})

describe('toUserUpdate', () => {
  it('권한 없이 계정 번호와 모든 값을 담는다', () => {
    expect(toUserUpdate(form, user)).toEqual({
      account_id: 7,
      name: '김외부',
      email: 'guest@example.com',
      corporation: '법인',
      team: '',
      part: '',
    })
  })

  it('로그인한 사용자는 원래 메일을 보낸다', () => {
    expect(toUserUpdate(form, { ...user, has_logged_in: true })).toMatchObject({ email: 'old@example.com' })
  })

  it.each([
    ['성명', { name: ' ' }, '성명을 입력해 주세요'],
    ['메일', { email: ' ' }, '메일을 입력해 주세요'],
  ])('%s이 없으면 안내를 돌려준다', (_name, values, message) => {
    expect(toUserUpdate({ ...form, ...values }, user)).toBe(message)
  })
})
