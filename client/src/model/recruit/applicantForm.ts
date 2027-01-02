import type { ApplicantProfile, NewApplicant } from './applicantApi.ts'
import type { Applicant } from './postingApi.ts'

/** 등록 창과 수정 창의 글자 칸. 스킬은 알약으로 따로 다룬다. */
export type ApplicantForm = Omit<NewApplicant, 'posting_id' | 'skills'>

/** 칸마다 적을 수 있는 글자 수. */
export const MAX_LENGTHS = {
  name: 50,
  email: 254,
  phone: 30,
  career_summary: 1000,
  resume_link: 2000,
  portfolio_link: 2000,
  desired_salary: 100,
  memo: 200,
} as const

/** 한국 날짜 `YYYY-MM-DD`. */
export function koreanDate(now: Date): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function emptyApplicantForm(today: string): ApplicantForm {
  return {
    name: '',
    applied_on: today,
    email: '',
    phone: '',
    career_summary: '',
    resume_link: '',
    portfolio_link: '',
    desired_salary: '',
    memo: '',
  }
}

/** 처음 값에서 고친 것이 있는지. */
export function isChanged(form: ApplicantForm, initial: ApplicantForm): boolean {
  return (Object.keys(initial) as (keyof ApplicantForm)[]).some((field) => form[field] !== initial[field])
}

/** 이메일과 전화번호는 필수다. 형식은 서버가 판단한다. */
function missingContact({ email, phone }: { email: string; phone: string }): string | null {
  if (!email.trim()) return '이메일을 입력해 주세요'
  if (!phone.trim()) return '전화번호를 입력해 주세요'
  return null
}

/** 앞뒤 공백을 지운 보낼 값. 필수 값이 비었으면 안내 문구를 돌려준다. 나머지 규칙은 서버가 판단한다. */
export function toNewApplicant(form: ApplicantForm, postingId: string, skills: string[]): NewApplicant | string {
  const applicant: NewApplicant = {
    posting_id: postingId,
    name: form.name.trim(),
    applied_on: form.applied_on,
    email: form.email.trim(),
    phone: form.phone.trim(),
    career_summary: form.career_summary.trim(),
    resume_link: form.resume_link.trim(),
    portfolio_link: form.portfolio_link.trim(),
    desired_salary: form.desired_salary.trim(),
    memo: form.memo.trim(),
    skills,
  }
  if (!applicant.name) return '이름을 입력해 주세요'
  if (!applicant.applied_on) return '지원일을 입력해 주세요'
  return missingContact(applicant) ?? applicant
}

/** `YYYY-MM-DD` 형식의 실제 날짜인지. 날짜 칸은 그 밖의 값을 비워 보인다. */
function isDate(value: string): boolean {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

/** 수정 창에 채우는 지금 값. 창에 보일 수 없는 값은 비운다. 메모 칸은 없다. */
export function toEditForm(applicant: Applicant): ApplicantForm {
  return {
    name: applicant.name,
    applied_on: isDate(applicant.applied_on) ? applicant.applied_on : '',
    email: applicant.email ?? '',
    phone: applicant.phone ?? '',
    career_summary: applicant.career_summary,
    resume_link: applicant.resume_link ?? '',
    portfolio_link: applicant.portfolio_link ?? '',
    desired_salary: applicant.desired_salary ?? '',
    memo: '',
  }
}

/** 시트에 값이 있지만 읽을 수 없어 수정 창에 비어 보이는 칸. 서버는 웹 주소가 아닌 링크를 null로 보낸다. */
export function unreadableFields({ applied_on, resume_link, portfolio_link }: Applicant): (keyof ApplicantForm)[] {
  const fields: (keyof ApplicantForm)[] = []
  if (applied_on !== '' && !isDate(applied_on)) fields.push('applied_on')
  if (resume_link === null) fields.push('resume_link')
  if (portfolio_link === null) fields.push('portfolio_link')
  return fields
}

const PROFILE_FIELDS: Exclude<keyof ApplicantProfile, 'skills'>[] = [
  'name',
  'applied_on',
  'email',
  'phone',
  'career_summary',
  'resume_link',
  'portfolio_link',
  'desired_salary',
]

/** 순서와 대소문자까지 같은 목록인지. 공백, 빈 값, 겹친 값은 알약을 만들 때 이미 없앴다. */
function isSameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

/**
 * 고친 항목만 앞뒤 공백을 지워 담는다. 필수 값을 지웠으면 안내 문구를 돌려준다.
 * 고치지 않은 칸은 확인하지 않는다. 다만 고친 것이 있으면 이메일과 전화번호는 고치지 않았어도 비어 있지 않아야 한다.
 */
export function toChanges(
  form: ApplicantForm,
  initial: ApplicantForm,
  skills: string[],
  initialSkills: string[],
): Partial<ApplicantProfile> | string {
  const changes: Partial<ApplicantProfile> = Object.fromEntries(
    PROFILE_FIELDS.filter((field) => form[field].trim() !== initial[field].trim()).map((field) => [
      field,
      form[field].trim(),
    ]),
  )
  if (!isSameList(skills, initialSkills)) changes.skills = skills
  if (changes.name === '') return '이름을 입력해 주세요'
  if (changes.applied_on === '') return '지원일을 입력해 주세요'
  if (Object.keys(changes).length === 0) return changes
  return missingContact(form) ?? changes
}

/** 저장한 메모와 다른지. 앞뒤 공백은 보지 않는다. */
export function isMemoChanged(draft: string, saved: string): boolean {
  return draft.trim() !== saved.trim()
}

/** 같은 이름이 있는지. 앞뒤 공백은 보지 않는다. */
export function hasSameName(names: string[], name: string): boolean {
  const normalize = (value: string) => value.normalize('NFC').trim()
  return names.some((other) => normalize(other) === normalize(name))
}
