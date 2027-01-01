import { describe, expect, it } from 'vitest'
import type { ResumeExtract } from '../../../src/model/recruit/applicantApi.ts'
import { emptyApplicantForm, toChanges } from '../../../src/model/recruit/applicantForm.ts'
import { addResume, mergeResumes, removeResume, type Autofilled } from '../../../src/model/recruit/resumeAutofill.ts'

function extract(values: Partial<ResumeExtract> = {}): ResumeExtract {
  return { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [], ...values }
}

const resume = extract({ name: '이력서이름', career_summary: '이력서 경력', desired_salary: '4500' })
const portfolio = extract({ name: '포트폴리오이름', email: 'p@example.com', career_summary: '포트폴리오 경력' })

const original = { ...emptyApplicantForm('2027-01-01'), name: '원래이름', email: 'old@example.com', memo: '메모' }
const start: Autofilled = { form: original, marks: {} }

/** 관리자가 칸을 고친 뒤. */
function edit({ form, marks }: Autofilled, field: 'name' | 'email', value: string): Autofilled {
  const rest = { ...marks }
  delete rest[field]
  return { form: { ...form, [field]: value }, marks: rest }
}

describe('mergeResumes', () => {
  it('두 파일에 있는 값은 이력서의 것을 쓰고, 이력서에 없는 칸만 포트폴리오로 채운다', () => {
    const merged = mergeResumes({ portfolio, resume })

    expect(merged).toStrictEqual({
      values: {
        name: { value: '이력서이름', source: 'resume' },
        email: { value: 'p@example.com', source: 'portfolio' },
        career_summary: { value: '이력서 경력', source: 'resume' },
        desired_salary: { value: '4500', source: 'resume' },
      },
      missing: [],
      invalid: [],
    })
  })

  it('이력서에서 규칙에 어긋나 비운 칸은 포트폴리오로 채운다', () => {
    const merged = mergeResumes({ resume: extract({ invalid_fields: ['name'] }), portfolio })

    expect(merged.values.name).toStrictEqual({ value: '포트폴리오이름', source: 'portfolio' })
    expect(merged.invalid).toStrictEqual([])
  })

  it('채우지 못한 칸은 찾지 못한 것과 직접 확인할 것을 나눈다', () => {
    const merged = mergeResumes({
      resume: extract({ name: '이력서이름', invalid_fields: ['desired_salary'] }),
      portfolio: extract({ invalid_fields: ['email'] }),
    })

    expect(merged.missing).toStrictEqual(['career_summary'])
    expect(merged.invalid).toStrictEqual(['email', 'desired_salary'])
  })

  it('결과가 없으면 채우는 칸이 없다', () => {
    expect(mergeResumes({}).values).toStrictEqual({})
  })
})

describe('addResume', () => {
  it('찾은 칸은 값이 있어도 바꾸고 이전 값을 남긴다. 찾지 못한 칸은 그대로다', () => {
    const { form, marks } = addResume(start, { resume }, 'resume')

    expect(form).toStrictEqual({ ...original, name: '이력서이름', career_summary: '이력서 경력', desired_salary: '4500' })
    expect(marks).toStrictEqual({
      name: { source: 'resume', previous: '원래이름' },
      career_summary: { source: 'resume', previous: '' },
      desired_salary: { source: 'resume', previous: '' },
    })
    expect(start).toStrictEqual({ form: original, marks: {} })
  })

  it('고른 순서와 상관없이 이력서의 값이 들어간다', () => {
    const resumeFirst = addResume(addResume(start, { resume }, 'resume'), { resume, portfolio }, 'portfolio')
    const portfolioFirst = addResume(addResume(start, { portfolio }, 'portfolio'), { resume, portfolio }, 'resume')

    expect(resumeFirst).toStrictEqual(portfolioFirst)
    expect(resumeFirst.form.career_summary).toBe('이력서 경력')
    expect(resumeFirst.marks.name).toStrictEqual({ source: 'resume', previous: '원래이름' })
    expect(resumeFirst.marks.email).toStrictEqual({ source: 'portfolio', previous: 'old@example.com' })
  })

  it('새로 읽은 파일에서 가져오지 않는 칸은 고친 값을 그대로 둔다', () => {
    const edited = edit(addResume(start, { resume }, 'resume'), 'name', '고친이름')

    const next = addResume(edited, { resume, portfolio }, 'portfolio')

    expect(next.form.name).toBe('고친이름')
    expect(next.marks.name).toBeUndefined()
    expect(next.form.email).toBe('p@example.com')
  })

  it('새로 읽은 파일에서 찾은 칸은 고친 값도 바꾼다', () => {
    const next = addResume(edit(start, 'name', '고친이름'), { resume }, 'resume')

    expect(next.form.name).toBe('이력서이름')
    expect(next.marks.name).toStrictEqual({ source: 'resume', previous: '고친이름' })
  })

  it('수정 창은 읽어서 달라진 항목만 보낸다', () => {
    const { form } = addResume(start, { resume: extract({ name: '원래이름', email: 'new@example.com' }) }, 'resume')

    expect(toChanges(form, original)).toStrictEqual({ email: 'new@example.com' })
  })
})

describe('removeResume', () => {
  const both = addResume(addResume(start, { portfolio }, 'portfolio'), { resume, portfolio }, 'resume')

  it('이력서를 빼면 포트폴리오의 값으로, 없으면 바꾸기 전 값으로 돌린다', () => {
    const { form, marks } = removeResume(both, { portfolio })

    expect(form).toStrictEqual({
      ...original,
      name: '포트폴리오이름',
      email: 'p@example.com',
      career_summary: '포트폴리오 경력',
    })
    expect(marks.name).toStrictEqual({ source: 'portfolio', previous: '원래이름' })
    expect(marks.desired_salary).toBeUndefined()
  })

  it('포트폴리오를 빼면 거기서만 읽은 칸이 돌아간다', () => {
    const { form, marks } = removeResume(both, { resume })

    expect(form.email).toBe('old@example.com')
    expect(form.name).toBe('이력서이름')
    expect(marks.email).toBeUndefined()
  })

  it('모두 빼면 처음 값이 된다', () => {
    expect(removeResume(removeResume(both, { resume }), {})).toStrictEqual(start)
  })

  it('고친 값은 그대로 둔다', () => {
    const edited = edit(edit(both, 'name', '고친이름'), 'email', 'mine@example.com')

    const { form } = removeResume(removeResume(edited, { portfolio }), {})

    expect(form).toStrictEqual({ ...original, name: '고친이름', email: 'mine@example.com' })
  })

  it('다른 파일로 바꾸면 앞 파일의 값이 남지 않는다', () => {
    const other = extract({ email: 'other@example.com' })

    const { form, marks } = addResume(
      removeResume(addResume(start, { resume }, 'resume'), {}),
      { resume: other },
      'resume',
    )

    expect(form).toStrictEqual({ ...original, email: 'other@example.com' })
    expect(marks).toStrictEqual({ email: { source: 'resume', previous: 'old@example.com' } })
  })
})
