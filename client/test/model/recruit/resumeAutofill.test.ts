import { describe, expect, it } from 'vitest'
import type { ResumeExtract } from '../../../src/model/recruit/applicantApi.ts'
import { emptyApplicantForm, toChanges } from '../../../src/model/recruit/applicantForm.ts'
import { addResume, removeResume, type Autofilled } from '../../../src/model/recruit/resumeAutofill.ts'

function extract(values: Partial<ResumeExtract> = {}): ResumeExtract {
  return { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [], provider: 'gemini', ...values }
}

const resume = extract({ name: '이력서이름', career_summary: '이력서 경력', desired_salary: '4500' })

const original = { ...emptyApplicantForm('2027-01-01'), name: '원래이름', email: 'old@example.com', phone: '010-0000-0000', memo: '메모' }
const start: Autofilled = { form: original, marks: {} }

/** 관리자가 칸을 고친 뒤. */
function edit({ form, marks }: Autofilled, field: 'name' | 'email', value: string): Autofilled {
  const rest = { ...marks }
  delete rest[field]
  return { form: { ...form, [field]: value }, marks: rest }
}

describe('addResume', () => {
  it('찾은 칸은 값이 있어도 바꾸고 이전 값을 남긴다. 찾지 못한 칸은 그대로다', () => {
    const { form, marks } = addResume(start, resume)

    expect(form).toStrictEqual({ ...original, name: '이력서이름', career_summary: '이력서 경력', desired_salary: '4500' })
    expect(marks).toStrictEqual({
      name: { previous: '원래이름' },
      career_summary: { previous: '' },
      desired_salary: { previous: '' },
    })
    expect(start).toStrictEqual({ form: original, marks: {} })
  })

  it('고친 값도 찾은 칸이면 바꾼다', () => {
    const next = addResume(edit(start, 'name', '고친이름'), resume)

    expect(next.form.name).toBe('이력서이름')
    expect(next.marks.name).toStrictEqual({ previous: '고친이름' })
  })

  it('수정 창은 읽어서 달라진 항목만 보낸다', () => {
    const { form } = addResume(start, extract({ name: '원래이름', email: 'new@example.com' }))

    expect(toChanges(form, original, [], [])).toStrictEqual({ email: 'new@example.com' })
  })
})

describe('removeResume', () => {
  const added = addResume(start, extract({ name: '이력서이름', email: 'new@example.com' }))

  it('빼면 바꾸기 전 값으로 돌린다', () => {
    expect(removeResume(added)).toStrictEqual(start)
  })

  it('고친 값은 그대로 둔다', () => {
    const { form, marks } = removeResume(edit(added, 'name', '고친이름'))

    expect(form).toStrictEqual({ ...original, name: '고친이름' })
    expect(marks).toStrictEqual({})
  })

  it('다른 파일로 바꾸면 앞 파일의 값이 남지 않는다', () => {
    const other = extract({ email: 'other@example.com' })

    const { form, marks } = addResume(removeResume(addResume(start, resume)), other)

    expect(form).toStrictEqual({ ...original, email: 'other@example.com' })
    expect(marks).toStrictEqual({ email: { previous: 'old@example.com' } })
  })
})
