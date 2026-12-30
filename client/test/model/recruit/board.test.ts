import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cardDaysText,
  applyMoves,
  countApplicants,
  insertApplicant,
  isClosedPosting,
  overdueText,
  postingCounts,
  roundText,
  salaryText,
  toColumns,
} from '../../../src/model/recruit/board.ts'
import type { Applicant, ApplicantStage } from '../../../src/model/recruit/postingApi.ts'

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
  afterEach(() => {
    vi.useRealTimers()
  })

  const applicants = [
    applicant(1, 'REJECTED'),
    applicant(2, 'DOCUMENT'),
    applicant(3, 'INTERVIEW_REQUEST'),
    applicant(4, 'INTERVIEW_DONE'),
    applicant(5, 'ONBOARDING'),
    applicant(8, 'REJECTED'),
    applicant(9, 'DOCUMENT'),
    applicant(0, 'DOCUMENT'),
  ]

  it('단계에 맞는 5칸에 받은 순서대로 넣는다', () => {
    const columns = toColumns(applicants)

    expect(columns.map(({ label, description }) => [label, description])).toEqual([
      ['불합격', '전형 종료'],
      ['서류 접수', '관리자 차례'],
      ['면접 요청', '시간 잡는 중'],
      ['면접 완료', '면접관 차례'],
      ['입사 프로세스', '협의·입사 준비'],
    ])
    expect(columns.map((column) => ids(column.applicants))).toEqual([[1, 8], [2, 9, 0], [3], [4], [5]])
  })

  it('지원자가 없으면 5칸이 모두 비어 있다', () => {
    expect(toColumns([]).map((column) => column.applicants.length)).toEqual([0, 0, 0, 0, 0])
  })

  it.each([
    [0, '오늘'],
    [1, '1일째'],
    [null, '날짜 없음'],
    [undefined, '입사 프로세스 중'],
  ])('며칠째가 %s이면 "%s"로 보여준다', (days_in_stage, text) => {
    expect(cardDaysText(applicant(1, 'ONBOARDING', { days_in_stage }))).toBe(text)
  })

  it.each([
    ['2026-12-28T12:00:00+09:00', 0, '12/28'],
    ['2026-12-28T12:00:00+09:00', 8, '12/20'],
    // 한국 자정 앞뒤
    ['2026-12-20T23:59:59+09:00', 0, '12/20'],
    ['2026-12-21T00:00:00+09:00', 0, '12/21'],
    ['2026-12-21T00:00:00+09:00', 1, '12/20'],
    // 달과 해가 바뀐다
    ['2026-03-01T00:30:00+09:00', 1, '2/28'],
    ['2027-01-01T00:00:00+09:00', 0, '1/1'],
    ['2027-01-01T00:00:00+09:00', 1, '12/31'],
    ['2027-01-03T08:00:00+09:00', 5, '12/29'],
  ])('지금이 %s이고 며칠째가 %i인 불합격은 옮긴 날짜 "%s"로 보여준다', (now, days_in_stage, text) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(now))

    expect(cardDaysText(applicant(1, 'REJECTED', { days_in_stage }))).toBe(text)
  })

  it('옮긴 날짜를 모르는 불합격은 "날짜 없음"으로 보여준다', () => {
    expect(cardDaysText(applicant(1, 'REJECTED', { days_in_stage: null }))).toBe('날짜 없음')
  })

  it.each(['INTERVIEW_REQUEST', 'INTERVIEW_DONE'] as const)('%s 단계는 1차부터 차수를 표시한다', (stage) => {
    expect(roundText(applicant(1, stage))).toBe('1차')
    expect(roundText(applicant(1, stage, { interview_round: 2 }))).toBe('2차')
  })

  it.each(['DOCUMENT', 'ONBOARDING', 'REJECTED'] as const)(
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

    const moved = applyMoves(list, { 1: 'INTERVIEW_REQUEST', 99: 'ONBOARDING' })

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
      stage_counts: { DOCUMENT: 4, INTERVIEW_REQUEST: 1, INTERVIEW_DONE: 1, ONBOARDING: 1 },
      overdue_count: 1,
    })
  })

  it('공고 줄의 인원 수는 칸 순서의 짧은 이름으로 나온다', () => {
    const counts = { ONBOARDING: 1, INTERVIEW_DONE: 1, INTERVIEW_REQUEST: 0, DOCUMENT: 2 }

    const text = postingCounts(counts).map(({ label, count }) => `${label} ${count}`)

    expect(text.join(' · ')).toBe('서류 2 · 면접요청 0 · 면접완료 1 · 입사 1')
    expect(postingCounts(undefined)).toEqual([])
  })

  it.each([
    [2, '오래 멈춤 2'],
    [0, null],
    [undefined, null],
  ])('주황 개수가 %s이면 문구는 %s', (count, text) => {
    expect(overdueText(count)).toBe(text)
  })
})
