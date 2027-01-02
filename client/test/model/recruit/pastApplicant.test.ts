import { describe, expect, it } from 'vitest'
import { findPastApplicants } from '../../../src/model/recruit/pastApplicant.ts'
import type { Applicant, Board } from '../../../src/model/recruit/postingApi.ts'

const person = (applicant_id: number, changes: Partial<Applicant> = {}): Applicant => ({
  applicant_id,
  name: `지원자${applicant_id}`,
  stage: 'REJECTED',
  interview_round: 0,
  applied_on: '2026-12-01',
  career_summary: '',
  portfolio_link: null,
  email: 'same@example.com',
  phone: '010-0000-0000',
  days_in_stage: 10,
  source_applicant_id: null,
  ...changes,
})

const board = (posting_id: string, ...applicants: Applicant[]): Board => ({
  posting: { posting_id, title: `공고 ${posting_id}`, job: '', status: '마감', link: null },
  interviewer_count: 0,
  applicants,
})

const found = (...boards: Board[]) =>
  findPastApplicants(boards, 'NEW').map(({ applicant, added }) => [applicant.applicant_id, added?.applicant_id ?? null])

describe('pastApplicant', () => {
  it('다른 공고의 불합격자만 나오고, 이 공고의 불합격 카드는 나오지 않는다', () => {
    const boards = [board('NEW', person(1)), board('A', person(2), person(3, { stage: 'DOCUMENT' }))]

    expect(found(...boards)).toEqual([[2, null]])
  })

  it('이메일, 전화번호, 이름이 같아도 이어지지 않았으면 다른 사람이다', () => {
    const boards = [board('NEW', person(9, { stage: 'DOCUMENT', name: '지원자1' })), board('A', person(1), person(2))]

    expect(found(...boards)).toEqual([
      [2, null],
      [1, null],
    ])
  })

  it('이 공고에 추가한 사람은 추가한 카드와 함께 남고, 카드를 지우면 추가하지 않은 것이 된다', () => {
    const before = board('A', person(1))
    const added = person(40, { stage: 'ONBOARDING', source_applicant_id: 1 })

    expect(found(board('NEW', added), before)).toEqual([[1, 40]])
    expect(found(board('NEW'), before)).toEqual([[1, null]])
  })

  it('이어진 사람은 하나로 보고, 삭제된 카드에서는 그 번호까지만 따라간다', () => {
    // 1번은 삭제됐다
    const boards = [
      board('NEW', person(40, { stage: 'DOCUMENT', source_applicant_id: 3 })),
      board('A', person(2, { source_applicant_id: 1, days_in_stage: 30 })),
      board('B', person(3, { source_applicant_id: 1, days_in_stage: 3 })),
    ]

    expect(found(...boards)).toEqual([[3, 40]])
  })

  it('처음부터 이 공고에 있는 사람은 나오지 않는다', () => {
    const boards = [board('NEW', person(1, { stage: 'DOCUMENT' })), board('A', person(2, { source_applicant_id: 1 }))]

    expect(found(...boards)).toEqual([])
  })

  it('번호가 서로를 가리켜도 끝나고 한 사람으로 본다', () => {
    const boards = [
      board(
        'A',
        person(1, { source_applicant_id: 2 }),
        person(2, { source_applicant_id: 1 }),
        person(3, { source_applicant_id: 1, days_in_stage: 1 }),
      ),
    ]

    expect(found(...boards)).toEqual([[3, null]])
  })

  it('불합격한 날이 최근인 순이고, 같으면 번호가 큰 순, 날짜를 읽을 수 없으면 맨 뒤다', () => {
    const boards = [
      board(
        'A',
        person(1, { days_in_stage: null }),
        person(2, { days_in_stage: 5 }),
        person(3, { days_in_stage: 0 }),
        person(4, { days_in_stage: 5 }),
      ),
    ]

    expect(found(...boards).map(([id]) => id)).toEqual([3, 4, 2, 1])
  })
})
