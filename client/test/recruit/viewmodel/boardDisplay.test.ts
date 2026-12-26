import { describe, expect, it } from 'vitest'
import type { Applicant, PostingListItem } from '../../../src/recruit/model/postingApi.ts'
import { STAGE_OPTIONS, toCardColumns, toClosedCard, toDetail, toPostingRow } from '../../../src/recruit/viewmodel/boardDisplay.ts'

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'INTERVIEW_DONE',
  interview_round: 2,
  applied_on: '2026-12-01',
  career_summary: '경력',
  portfolio_link: null,
  resume_link: 'https://example.com/resume',
  days_in_stage: 8,
  is_overdue: true,
}

const posting: PostingListItem = {
  posting_id: 'A',
  title: '공고 A',
  status: '진행',
  link: null,
  can_view_applicants: true,
  stage_counts: { DOCUMENT: 2, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 1, EVALUATION: 1, OFFER: 2, HIRED: 1 },
  overdue_count: 2,
}

const labels = (value: Applicant) => toDetail(value).items.map(({ label }) => label)

describe('boardDisplay', () => {
  it('공고 줄의 인원 수, 오래 멈춤, 상태 구분을 만든다', () => {
    const row = toPostingRow(posting)

    expect(row.counts.map(({ label, count }) => `${label} ${count}`).join(' · ')).toBe(
      '서류 2 · 면접요청 0 · 면접완료 1 · 평가 1 · 오퍼 2 · 입사 1',
    )
    expect(row).toMatchObject({ statusKind: 'open', overdue: '오래 멈춤 2' })
    expect(toPostingRow({ ...posting, stage_counts: undefined, overdue_count: 0 })).toMatchObject({
      counts: [],
      overdue: null,
    })
  })

  it.each([
    [' 마감 ', 'closed'],
    ['진행'.normalize('NFD'), 'open'],
    ['작성중', 'other'],
  ])('상태 "%s"의 구분은 %s', (status, kind) => {
    expect(toPostingRow({ ...posting, status }).statusKind).toBe(kind)
  })

  it('칸의 카드에 차수, 며칠째, 기다리는 사람, 주황 여부를 담는다', () => {
    const columns = toCardColumns([applicant], ['면접관A'])

    expect(columns).toHaveLength(6)
    expect(columns[2].cards).toEqual([
      {
        applicant_id: 1,
        stage: 'INTERVIEW_DONE',
        saving: false,
        name: '지원자A',
        round: '2차',
        stageLabel: null,
        daysText: '8일째',
        waiting: '면접관A',
        overdue: true,
      },
    ])
  })

  it('면접요청과 면접완료 카드에만 1차부터 차수를 담는다', () => {
    const stages = ['DOCUMENT', 'INTERVIEW_REQUEST', 'INTERVIEW_DONE', 'EVALUATION', 'OFFER', 'HIRED'] as const
    const columns = toCardColumns(
      stages.map((stage, index) => ({ ...applicant, applicant_id: index + 1, stage, interview_round: 1 })),
      [],
    )

    expect(columns.map(({ cards }) => cards[0].round)).toEqual([null, '1차', '1차', null, null, null])
  })

  it('저장 중인 카드와 상세에는 차수를 보여주지 않는다', () => {
    expect(toCardColumns([applicant], [], { 1: 'INTERVIEW_DONE' })[2].cards[0]).toMatchObject({
      saving: true,
      round: null,
    })
    expect(toDetail(applicant, { moving: true })).toMatchObject({ saving: true, stageText: '면접완료' })
  })

  it('메모는 읽기 항목이 아니라 입력 칸으로 만든다', () => {
    expect(toDetail(applicant).memo).toBeNull()
    expect(toDetail({ ...applicant, memo: '메모' }).memo).toMatchObject({ value: '메모', unchanged: true })
    expect(toDetail({ ...applicant, memo: '메모' }, { memoDraft: ' 메모 ' }).memo).toMatchObject({ unchanged: true })
    expect(toDetail({ ...applicant, memo: '메모' }, { memoDraft: '' }).memo).toMatchObject({
      value: '',
      unchanged: false,
    })
  })

  it('정보나 메모를 저장 중인 카드는 막되 차수는 그대로 보여준다', () => {
    expect(toCardColumns([applicant], [], {}, [1])[2].cards[0]).toMatchObject({ saving: true, round: '2차' })
  })

  it('단계를 고르는 항목은 보류와 불합격까지 8개다', () => {
    expect(STAGE_OPTIONS.map(({ label }) => label)).toEqual([
      '서류접수',
      '면접요청',
      '면접완료',
      '평가',
      '오퍼레터',
      '입사확정',
      '보류',
      '불합격',
    ])
  })

  it('보류와 불합격 카드에는 단계 이름을 담고 기다리는 사람이 없다', () => {
    expect(toClosedCard({ ...applicant, stage: 'ON_HOLD', is_overdue: false })).toMatchObject({
      stageLabel: '보류',
      waiting: null,
      round: null,
      overdue: false,
    })
  })

  it('상세 패널의 단계에는 차수를 붙인다', () => {
    expect(toDetail(applicant).stageText).toBe('면접완료 · 2차')
    expect(toDetail({ ...applicant, stage: 'EVALUATION' }).stageText).toBe('평가')
  })

  it('응답에 없는 값은 항목을 만들지 않는다', () => {
    const { days_in_stage: _days, is_overdue: _overdue, resume_link: _resume, ...hidden } = applicant

    expect(labels(hidden)).toEqual(['지원일', '경력 요약', '포트폴리오'])
    expect(labels({ ...applicant, email: '', desired_salary: '', memo: '' })).toEqual([
      '며칠째',
      '이메일',
      '지원일',
      '경력 요약',
      '이력서',
      '포트폴리오',
      '희망 연봉',
    ])
  })

  it('며칠째, 연봉, 링크를 보여줄 값으로 만든다', () => {
    const { items } = toDetail({ ...applicant, desired_salary: '4500' })
    const item = (label: string) => items.find((other) => other.label === label)

    expect(item('며칠째')?.value).toBe('8일째')
    expect(item('희망 연봉')?.value).toBe('4,500만원')
    expect(item('이력서')).toMatchObject({ value: 'https://example.com/resume', linkText: 'PDF 이력서 열기' })
    expect(item('포트폴리오')).toMatchObject({ value: null, linkText: '열기' })
  })

  it('이력서 링크가 null이면 항목을 만들고, 필드가 없으면 만들지 않는다', () => {
    const { resume_link: _resume, ...hidden } = applicant

    expect(toDetail({ ...applicant, resume_link: null }).items).toContainEqual({
      label: '이력서',
      value: null,
      linkText: 'PDF 이력서 열기',
    })
    expect(labels(hidden)).not.toContain('이력서')
  })
})
