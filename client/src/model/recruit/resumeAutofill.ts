import type { ResumeExtract } from './applicantApi.ts'
import type { ApplicantForm } from './applicantForm.ts'

/** PDF에서 읽어 채우는 칸. 안내에 적는 순서다. */
export const AUTOFILL_FIELDS = ['name', 'email', 'career_summary', 'desired_salary'] as const

export type AutofillField = (typeof AUTOFILL_FIELDS)[number]

/** 자동으로 바꾼 뒤 고치지 않은 칸의 표시. */
export interface AutofillMark {
  /** 자동으로 바꾸기 전의 값. */
  previous: string
}

export type AutofillMarks = Partial<Record<AutofillField, AutofillMark>>

/** 입력한 값과 표시. 관리자가 칸을 고치면 그 칸의 표시를 지워야 한다. */
export interface Autofilled {
  form: ApplicantForm
  marks: AutofillMarks
}

/** 파일을 읽은 뒤의 값. 찾은 칸만 바꾸고, 고친 값이 있어도 바꾼다. */
export function addResume({ form, marks }: Autofilled, result: ResumeExtract): Autofilled {
  const next = { form: { ...form }, marks: { ...marks } }
  for (const field of AUTOFILL_FIELDS) {
    const value = result[field]
    if (!value) continue
    next.form[field] = value
    next.marks[field] = { previous: form[field] }
  }
  return next
}

/** 파일을 뺀 뒤의 값. 표시가 있는 칸만 바꾸기 전 값으로 돌린다. */
export function removeResume({ form, marks }: Autofilled): Autofilled {
  const restored = { ...form }
  for (const field of AUTOFILL_FIELDS) {
    const mark = marks[field]
    if (mark) restored[field] = mark.previous
  }
  return { form: restored, marks: {} }
}
