import type { NewApplicant } from './applicantApi.ts'

/** 등록 창에 입력한 값. */
export type ApplicantForm = Omit<NewApplicant, 'posting_id'>

/** 칸마다 적을 수 있는 글자 수. */
export const MAX_LENGTHS = {
  name: 50,
  email: 254,
  career_summary: 1000,
  resume_link: 2000,
  portfolio_link: 2000,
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

/** 앞뒤 공백을 지운 보낼 값. 필수 값이 비었으면 안내 문구를 돌려준다. 나머지 규칙은 서버가 판단한다. */
export function toNewApplicant(form: ApplicantForm, postingId: string): NewApplicant | string {
  const applicant: NewApplicant = {
    posting_id: postingId,
    name: form.name.trim(),
    applied_on: form.applied_on,
    email: form.email.trim(),
    career_summary: form.career_summary.trim(),
    resume_link: form.resume_link.trim(),
    portfolio_link: form.portfolio_link.trim(),
    desired_salary: form.desired_salary.trim(),
    memo: form.memo.trim(),
  }
  if (!applicant.name) return '이름을 입력해 주세요'
  if (!applicant.applied_on) return '지원일을 입력해 주세요'
  return applicant
}

/** 같은 이름이 있는지. 앞뒤 공백은 보지 않는다. */
export function hasSameName(names: string[], name: string): boolean {
  const normalize = (value: string) => value.normalize('NFC').trim()
  return names.some((other) => normalize(other) === normalize(name))
}
