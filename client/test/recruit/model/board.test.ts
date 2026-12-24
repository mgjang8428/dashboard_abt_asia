import { describe, expect, it } from 'vitest'
import {
  cardDaysText,
  applyMoves,
  closedApplicants,
  countApplicants,
  insertApplicant,
  isClosedPosting,
  overdueText,
  postingCounts,
  roundText,
  salaryText,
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

  it.each(['INTERVIEW_REQUEST', 'INTERVIEW_DONE'] as const)('%s 단계는 1차부터 차수를 표시한다', (stage) => {
    expect(roundText(applicant(1, stage))).toBe('1차')
    expect(roundText(applicant(1, stage, { interview_round: 2 }))).toBe('2차')
  })

  it.each(['DOCUMENT', 'EVALUATION', 'OFFER', 'HIRED', 'ON_HOLD', 'REJECTED'] as const)(
    '%s 단계는 차수가 적혀 있어도 표시하지 않는다',
    (stage) => {
      expect(roundText(applicant(1, stage, { interview_round: 2 }))).toBeNull()
    },
  )

  it.each([
    ['4500', '4,500만원'],
    ['100000', '100,000만원'],
    ['협의', '협의'],
    ['4,500만', '4,500만'],
    ['', ''],
  ])('희망 연봉 "%s"는 "%s"로 보여준다', (value, text) => {
    expect(salaryText(value)).toBe(text)
  })

  it('마감 공고인지 알 수 있다', () => {
    expect(isClosedPosting(' 마감 ')).toBe(true)
    expect(isClosedPosting('마감'.normalize('NFD'))).toBe(true)
    expect(isClosedPosting('진행')).toBe(false)
  })

  it('새 지원자는 서버의 순서를 지켜 넣는다', () => {
    const list = [
      applicant(1, 'DOCUMENT', { days_in_stage: 3 }),
      applicant(2, 'DOCUMENT', { days_in_stage: 0, applied_on: '2026-12-01' }),
      applicant(3, 'DOCUMENT', { days_in_stage: 0, applied_on: '2026-12-20' }),
      applicant(4, 'DOCUMENT', { days_in_stage: null }),
    ]

    expect(ids(insertApplicant(list, applicant(5, 'DOCUMENT', { applied_on: '2026-12-10' })))).toEqual([1, 2, 5, 3, 4])
    expect(ids(insertApplicant([], applicant(5, 'DOCUMENT')))).toEqual([5])
  })

  it('저장 중인 이동은 0일, 주황 아님으로 옮겨 보이고 원래 목록은 그대로다', () => {
    const list = [
      applicant(1, 'DOCUMENT', { days_in_stage: 5, is_overdue: true }),
      applicant(2, 'INTERVIEW_REQUEST', { days_in_stage: 2 }),
    ]

    const moved = applyMoves(list, { 1: 'INTERVIEW_REQUEST', 99: 'OFFER' })

    expect(moved.map(({ applicant_id, stage }) => [applicant_id, stage])).toEqual([
      [2, 'INTERVIEW_REQUEST'],
      [1, 'INTERVIEW_REQUEST'],
    ])
    expect(moved[1]).toMatchObject({ days_in_stage: 0, is_overdue: false })
    expect(list[0]).toMatchObject({ stage: 'DOCUMENT', days_in_stage: 5 })
    expect(applyMoves(list, {})).toBe(list)
  })

  it('보드의 지원자로 공고 줄의 인원 수와 주황 개수를 센다', () => {
    const list = [...applicants, applicant(10, 'DOCUMENT', { is_overdue: true })]

    expect(countApplicants(list)).toEqual({
      stage_counts: { DOCUMENT: 4, INTERVIEW_REQUEST: 1, INTERVIEW_DONE: 1, EVALUATION: 1, OFFER: 1, HIRED: 1 },
      overdue_count: 1,
    })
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
