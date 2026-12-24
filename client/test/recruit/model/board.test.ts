import { describe, expect, it } from 'vitest'
import {
  cardDaysText,
  closedApplicants,
  overdueText,
  postingCounts,
  roundText,
  toColumns,
  waitingFor,
} from '../../../src/recruit/model/board.ts'
import type { Applicant, ApplicantStage } from '../../../src/recruit/model/postingApi.ts'

function applicant(applicant_id: number, stage: ApplicantStage, fields: Partial<Applicant> = {}): Applicant {
  return {
    applicant_id,
    name: `지원자${applicant_id}`,
    stage,
    interview_round: 1,
    applied_on: '2026-12-01',
    career_summary: '',
    portfolio_link: null,
    resume_link: null,
    days_in_stage: 0,
    is_overdue: false,
    ...fields,
  }
}

const ids = (applicants: Applicant[]) => applicants.map(({ applicant_id }) => applicant_id)

describe('board', () => {
  const applicants = [
    applicant(1, 'ON_HOLD'),
    applicant(2, 'DOCUMENT'),
    applicant(3, 'INTERVIEW_REQUEST'),
    applicant(4, 'INTERVIEW_DONE'),
    applicant(5, 'EVALUATION'),
    applicant(6, 'OFFER'),
    applicant(7, 'HIRED'),
    applicant(8, 'REJECTED'),
    applicant(9, 'DOCUMENT'),
    applicant(0, 'DOCUMENT'),
  ]

  it('단계에 맞는 6칸에 받은 순서대로 넣는다', () => {
    const columns = toColumns(applicants)

    expect(columns.map(({ label, description }) => [label, description])).toEqual([
      ['서류접수', '관리자 차례'],
      ['면접요청', '시간 잡는 중'],
      ['면접완료', '면접관 차례'],
      ['평가', '최종 결정 대기'],
      ['오퍼레터', '지원자와 협의'],
      ['입사확정', '입사 준비'],
    ])
    expect(columns.map((column) => ids(column.applicants))).toEqual([[2, 9, 0], [3], [4], [5], [6], [7]])
  })

  it('보류와 불합격은 한 칸에 묶는다', () => {
    expect(ids(closedApplicants(applicants))).toEqual([1, 8])
  })

  it('지원자가 없으면 6칸이 모두 비어 있다', () => {
    expect(toColumns([]).map((column) => column.applicants.length)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it.each([
    [0, '오늘'],
    [1, '1일째'],
    [null, '날짜 없음'],
    [undefined, '오퍼레터 중'],
  ])('며칠째가 %s이면 "%s"로 보여준다', (days_in_stage, text) => {
    expect(cardDaysText(applicant(1, 'OFFER', { days_in_stage }))).toBe(text)
  })

  it('차수는 2차부터 표시한다', () => {
    expect(roundText(applicant(1, 'INTERVIEW_REQUEST'))).toBeNull()
    expect(roundText(applicant(1, 'INTERVIEW_REQUEST', { interview_round: 2 }))).toBe('2차')
  })

  it('공고 줄의 인원 수는 칸 순서의 짧은 이름으로 나온다', () => {
    const counts = { HIRED: 1, OFFER: 2, EVALUATION: 1, INTERVIEW_DONE: 1, INTERVIEW_REQUEST: 0, DOCUMENT: 2 }

    const text = postingCounts(counts).map(({ label, count }) => `${label} ${count}`)

    expect(text.join(' · ')).toBe('서류 2 · 면접요청 0 · 면접완료 1 · 평가 1 · 오퍼 2 · 입사 1')
    expect(postingCounts(undefined)).toEqual([])
  })

  it.each([
    [2, '오래 멈춤 2'],
    [0, null],
    [undefined, null],
  ])('주황 개수가 %s이면 문구는 %s', (count, text) => {
    expect(overdueText(count)).toBe(text)
  })

  it.each([
    ['DOCUMENT', ['면접관A'], '관리자'],
    ['INTERVIEW_DONE', ['면접관A', '면접관B'], '면접관A, 면접관B'],
    ['INTERVIEW_DONE', [], '면접관 미지정'],
    ['INTERVIEW_REQUEST', ['면접관A'], null],
    ['EVALUATION', ['면접관A'], null],
    ['ON_HOLD', ['면접관A'], null],
  ] as const)('%s 단계, 면접관 %j이면 기다리는 사람은 %s', (stage, interviewers, expected) => {
    expect(waitingFor(applicant(1, stage), [...interviewers])).toBe(expected)
  })
})
