import { describe, expect, it } from 'vitest'
import {
  emptyApplicantForm,
  hasSameName,
  isChanged,
  koreanDate,
  toNewApplicant,
} from '../../../src/recruit/model/applicantForm.ts'

const empty = emptyApplicantForm('2026-12-25')

describe('applicantForm', () => {
  it('한국 날짜를 쓴다', () => {
    expect(koreanDate(new Date('2026-12-24T14:59:00Z'))).toBe('2026-12-24')
    expect(koreanDate(new Date('2026-12-24T15:00:00Z'))).toBe('2026-12-25')
  })

  it('앞뒤 공백을 지우고, 적지 않은 선택 항목은 빈 문자열로 보낸다', () => {
    expect(toNewApplicant({ ...empty, name: ' 지원자A ', memo: '  ' }, 'P-1')).toStrictEqual({
      posting_id: 'P-1',
      name: '지원자A',
      applied_on: '2026-12-25',
      email: '',
      career_summary: '',
      resume_link: '',
      portfolio_link: '',
      desired_salary: '',
      memo: '',
    })
  })

  it('이름과 지원일이 없으면 안내를 돌려준다', () => {
    expect(toNewApplicant({ ...empty, name: ' ' }, 'P-1')).toBe('이름을 입력해 주세요')
    expect(toNewApplicant({ ...empty, name: '지원자A', applied_on: '' }, 'P-1')).toBe('지원일을 입력해 주세요')
  })

  it('같은 이름은 앞뒤 공백을 빼고 비교한다', () => {
    expect(hasSameName([' 지원자A '], '지원자A  ')).toBe(true)
    expect(hasSameName(['지원자A'], '지원자B')).toBe(false)
  })

  it('처음 값에서 고친 것이 있는지 알 수 있다', () => {
    expect(isChanged(empty, empty)).toBe(false)
    expect(isChanged({ ...empty, memo: 'a' }, empty)).toBe(true)
  })
})
