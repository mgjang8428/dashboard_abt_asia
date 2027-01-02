import { describe, expect, it } from 'vitest'
import {
  emptyApplicantForm,
  hasSameName,
  isChanged,
  koreanDate,
  toChanges,
  toEditForm,
  toNewApplicant,
  unreadableFields,
} from '../../../src/model/recruit/applicantForm.ts'

const empty = emptyApplicantForm('2026-12-25')

const applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'DOCUMENT' as const,
  interview_round: 0,
  applied_on: '2026-12-01',
  career_summary: '경력',
  portfolio_link: 'https://example.com/p',
  resume_link: null,
  email: 'a@example.com',
  phone: '010-0000-0000',
  desired_salary: '협의',
  memo: '메모',
}

describe('applicantForm', () => {
  it('한국 날짜를 쓴다', () => {
    expect(koreanDate(new Date('2026-12-24T14:59:00Z'))).toBe('2026-12-24')
    expect(koreanDate(new Date('2026-12-24T15:00:00Z'))).toBe('2026-12-25')
  })

  it('앞뒤 공백을 지우고, 적지 않은 선택 항목은 빈 문자열로 보낸다', () => {
    const form = { ...empty, name: ' 지원자A ', email: ' a@example.com ', phone: ' 010-0000-0000 ', memo: '  ' }
    expect(toNewApplicant(form, 'P-1', [])).toStrictEqual({
      posting_id: 'P-1',
      name: '지원자A',
      applied_on: '2026-12-25',
      email: 'a@example.com',
      phone: '010-0000-0000',
      career_summary: '',
      resume_link: '',
      portfolio_link: '',
      desired_salary: '',
      memo: '',
      skills: [],
    })
    expect(toNewApplicant(form, 'P-1', ['포토샵'])).toMatchObject({ skills: ['포토샵'] })
  })

  it('이름과 지원일이 없으면 안내를 돌려준다', () => {
    expect(toNewApplicant({ ...empty, name: ' ' }, 'P-1', [])).toBe('이름을 입력해 주세요')
    expect(toNewApplicant({ ...empty, name: '지원자A', applied_on: '' }, 'P-1', [])).toBe('지원일을 입력해 주세요')
  })

  it('등록할 때 이메일과 전화번호가 비면 안내를 돌려준다', () => {
    const form = { ...empty, name: '지원자A', email: 'a@example.com', phone: '010-0000-0000' }

    expect(toNewApplicant({ ...form, email: ' ' }, 'P-1', [])).toBe('이메일을 입력해 주세요')
    expect(toNewApplicant({ ...form, phone: '' }, 'P-1', [])).toBe('전화번호를 입력해 주세요')
  })

  it('연락처가 빈 지원자는 고친 것이 있을 때만 두 칸을 확인한다', () => {
    const noEmail = toEditForm({ ...applicant, email: '' })
    const noPhone = toEditForm({ ...applicant, phone: '' })

    expect(toChanges(noEmail, noEmail, [], [])).toStrictEqual({})
    expect(toChanges({ ...noEmail, name: '지원자B' }, noEmail, [], [])).toBe('이메일을 입력해 주세요')
    expect(toChanges({ ...noPhone, name: '지원자B' }, noPhone, [], [])).toBe('전화번호를 입력해 주세요')
    expect(toChanges({ ...noPhone, phone: '010-1111-1111' }, noPhone, [], [])).toStrictEqual({ phone: '010-1111-1111' })
  })

  it('같은 이름은 앞뒤 공백을 빼고 비교한다', () => {
    expect(hasSameName([' 지원자A '], '지원자A  ')).toBe(true)
    expect(hasSameName(['지원자A'], '지원자B')).toBe(false)
  })

  it('처음 값에서 고친 것이 있는지 알 수 있다', () => {
    expect(isChanged(empty, empty)).toBe(false)
    expect(isChanged({ ...empty, memo: 'a' }, empty)).toBe(true)
  })

  it('수정 창에는 지금 값을 채우고 메모는 담지 않는다', () => {
    expect(toEditForm(applicant)).toStrictEqual({
      name: '지원자A',
      applied_on: '2026-12-01',
      email: 'a@example.com',
      phone: '010-0000-0000',
      career_summary: '경력',
      resume_link: '',
      portfolio_link: 'https://example.com/p',
      desired_salary: '협의',
      memo: '',
    })
    expect(toEditForm({ ...applicant, applied_on: '2026-02-30' }).applied_on).toBe('')
  })

  it('시트에 값이 있지만 읽을 수 없는 링크와 지원일 칸을 알려준다', () => {
    expect(unreadableFields(applicant)).toEqual(['resume_link'])
    expect(unreadableFields({ ...applicant, applied_on: '어제', resume_link: '', portfolio_link: null })).toEqual([
      'applied_on',
      'portfolio_link',
    ])
    expect(unreadableFields({ ...applicant, applied_on: '', resume_link: '' })).toEqual([])
  })

  it('바뀐 항목만 앞뒤 공백을 지워 담고, 지운 값은 빈 문자열이다', () => {
    const initial = toEditForm(applicant)

    expect(toChanges({ ...initial, name: ' 지원자A ' }, initial, [], [])).toStrictEqual({})
    expect(toChanges({ ...initial, desired_salary: ' 4500 ', career_summary: '' }, initial, [], [])).toStrictEqual({
      career_summary: '',
      desired_salary: '4500',
    })
    expect(toChanges({ ...initial, email: '' }, initial, [], [])).toBe('이메일을 입력해 주세요')
  })

  it('이름과 지원일은 지울 수 없지만, 처음부터 비어 보인 지원일은 막지 않는다', () => {
    const initial = toEditForm(applicant)

    expect(toChanges({ ...initial, name: ' ' }, initial, [], [])).toBe('이름을 입력해 주세요')
    expect(toChanges({ ...initial, applied_on: '' }, initial, [], [])).toBe('지원일을 입력해 주세요')
    const unreadable = toEditForm({ ...applicant, applied_on: '어제' })
    expect(toChanges({ ...unreadable, name: '지원자B' }, unreadable, [], [])).toStrictEqual({ name: '지원자B' })
  })
})
