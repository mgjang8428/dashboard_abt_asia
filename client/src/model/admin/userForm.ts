import type { NewUser, Role, User, UserUpdate } from './userApi.ts'
import { GENERAL_ROLE_ID } from './userList.ts'

/** 등록·수정 창에 입력한 값. */
export interface UserForm {
  name: string
  email: string
  /** 고르지 않았으면 null. 등록할 때만 쓴다. */
  role_id: number | null
  corporation: string
  team: string
  part: string
}

/** 등록 창의 처음 값. 일반 권한이 목록에 없으면 고르지 않은 상태로 둔다. */
export function emptyUserForm(roles: Role[]): UserForm {
  const hasGeneral = roles.some((role) => role.role_id === GENERAL_ROLE_ID)
  return { name: '', email: '', role_id: hasGeneral ? GENERAL_ROLE_ID : null, corporation: '', team: '', part: '' }
}

/** 수정 창의 처음 값. */
export function toUserForm({ name, email, role_id, corporation, team, part }: User): UserForm {
  return { name, email, role_id, corporation, team, part }
}

/** 앞뒤 공백을 뺀 값. */
export function cleanUserForm(form: UserForm): UserForm {
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    role_id: form.role_id,
    corporation: form.corporation.trim(),
    team: form.team.trim(),
    part: form.part.trim(),
  }
}

/** 등록할 때 보낼 값. 필수 값이 비었으면 안내 문구를 돌려준다. 메일 형식은 서버가 판단한다. */
export function toNewUser(form: UserForm): NewUser | string {
  const { role_id, ...values } = cleanUserForm(form)
  if (!values.name) return '성명을 입력해 주세요'
  if (!values.email) return '메일을 입력해 주세요'
  if (role_id === null) return '권한을 골라 주세요'
  return { ...values, role_id }
}

/** 수정할 때 보낼 값. 로그인한 사용자의 메일은 원래 값을 보낸다. */
export function toUserUpdate(form: UserForm, user: User): UserUpdate | string {
  const { name, email, corporation, team, part } = cleanUserForm(form)
  const sentEmail = user.has_logged_in ? user.email : email
  if (!name) return '성명을 입력해 주세요'
  if (!sentEmail) return '메일을 입력해 주세요'
  return { account_id: user.account_id, name, email: sentEmail, corporation, team, part }
}
