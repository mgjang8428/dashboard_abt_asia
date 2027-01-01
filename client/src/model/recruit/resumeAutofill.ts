import type { ResumeExtract } from './applicantApi.ts'
import type { ApplicantForm } from './applicantForm.ts'

/** PDF에서 읽어 채우는 칸. 안내에 적는 순서다. */
export const AUTOFILL_FIELDS = ['name', 'email', 'career_summary', 'desired_salary'] as const

export type AutofillField = (typeof AUTOFILL_FIELDS)[number]

/** 읽은 파일의 종류. */
export type ResumeSource = 'resume' | 'portfolio'

/** 지금 고른 파일들의 읽은 결과. 고르지 않았거나 아직 읽지 못한 파일은 없다. */
export type ResumeResults = Partial<Record<ResumeSource, ResumeExtract>>

export interface MergedResume {
  /** 채울 수 있는 칸의 값과 그 값을 읽은 파일. */
  values: Partial<Record<AutofillField, { value: string; source: ResumeSource }>>
  /** 어느 파일에서도 찾지 못한 칸. */
  missing: AutofillField[]
  /** 찾았지만 규칙에 어긋나 비워서 직접 확인해야 하는 칸. */
  invalid: AutofillField[]
}

/** 자동으로 바꾼 뒤 고치지 않은 칸의 표시. */
export interface AutofillMark {
  source: ResumeSource
  /** 자동으로 바꾸기 전의 값. */
  previous: string
}

export type AutofillMarks = Partial<Record<AutofillField, AutofillMark>>

/** 입력한 값과 표시. 관리자가 칸을 고치면 그 칸의 표시를 지워야 한다. */
export interface Autofilled {
  form: ApplicantForm
  marks: AutofillMarks
}

/** 두 결과를 합친다. 이력서의 값을 먼저 쓰고, 이력서가 비운 칸만 포트폴리오로 채운다. */
export function mergeResumes(results: ResumeResults): MergedResume {
  const merged: MergedResume = { values: {}, missing: [], invalid: [] }
  for (const field of AUTOFILL_FIELDS) {
    const source = (['resume', 'portfolio'] as const).find((from) => results[from]?.[field])
    const value = source && results[source]?.[field]
    if (source && value) {
      merged.values[field] = { value, source }
    } else if (Object.values(results).some((result) => result.invalid_fields.includes(field))) {
      merged.invalid.push(field)
    } else {
      merged.missing.push(field)
    }
  }
  return merged
}

/**
 * 파일 하나를 읽은 뒤의 값. results에는 그 결과가 들어 있다.
 * 새로 읽은 파일에서 가져올 칸만 바꾸고, 고친 값이 있어도 바꾼다.
 */
export function addResume({ form, marks }: Autofilled, results: ResumeResults, added: ResumeSource): Autofilled {
  const next = { form: { ...form }, marks: { ...marks } }
  const { values } = mergeResumes(results)
  for (const field of AUTOFILL_FIELDS) {
    const found = values[field]
    if (found?.source !== added) continue
    next.form[field] = found.value
    next.marks[field] = { source: added, previous: marks[field]?.previous ?? form[field] }
  }
  return next
}

/**
 * 파일을 뺀 뒤의 값. remaining은 남은 파일의 결과다.
 * 표시가 있는 칸만 남은 파일의 값으로, 없으면 바꾸기 전 값으로 돌린다.
 */
export function removeResume({ form, marks }: Autofilled, remaining: ResumeResults): Autofilled {
  const next = { form: { ...form }, marks: { ...marks } }
  const { values } = mergeResumes(remaining)
  for (const field of AUTOFILL_FIELDS) {
    const mark = marks[field]
    if (!mark) continue
    const found = values[field]
    if (found) {
      next.form[field] = found.value
      next.marks[field] = { source: found.source, previous: mark.previous }
    } else {
      next.form[field] = mark.previous
      delete next.marks[field]
    }
  }
  return next
}
